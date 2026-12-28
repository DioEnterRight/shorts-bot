#!/usr/bin/env python3
"""Builds the four skills that work alone (Claude or a free model, Hindi or English) from this repository's own sources.

    python sz/ours/skills/build.py [--out DIR] [--only org-claude-hindi] [--zip]

Every skill is one folder: SKILL.md (the AI reads it first), setup.py, guide/, licences and studio/ (judges, rules, engine, ONE language's library, sound).
Nothing is kept twice in git: the built folders go outside the repository. What is ours alone (the bot, posting, keys, private voices, names, paths) stays
out: clean() rewrites the words, leaks() stops the build when something slipped through.
"""
from __future__ import annotations

import argparse
import ast
import json
import re
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
SRC = Path(__file__).resolve().parent / "src"
OURS, PACK = ROOT / "sz" / "ours", ROOT / "sz" / "pack"
KIT = ROOT / ".claude" / "skills" / "animated-shorts-kit"
ENGINE = PACK / "plugin" / "skills" / "org-visual" / "engine"
SKILLS = {f"org-{w}-{n}": (w, lg) for w in ("claude", "free") for n, lg in (("hindi", "hi"), ("english", "en"))}
TEXT = {".py", ".js", ".mjs", ".md", ".json", ".txt", ".html", ".sh", ".yaml", ".yml", ".css"}

DESK = ("film_judge", "maker_talk", "free_story", "persons", "sketches", "story_craft", "intended", "effects", "director", "judge_rules", "judge_quality", "model_keywords", "model_spares", "variety", "look", "sz_sound", "sz_voice", "voice", "sz_loud", "sz_gate",
        "sound_approved", "sound_judge", "sz_key")
TOOLS = ("sz_rules.py", "heard.py", "camera_plan.py", "one_draw.py", "chunk_keep.py", "thumb.py", "model_lib.py", "lib_film.py", "look_film.py", "camera_rules.mjs", "stagecheck.mjs",
         "hand_rules.mjs", "hand_measure.mjs", "hand_probe.mjs", "motion_pairs.mjs", "opaque_check.mjs", "opencheck.mjs", "walkcheck.mjs", "patient.mjs", "undrawn.mjs", "model_probe.mjs",
         "add-ours.mjs", "cast_lint.mjs", "look_probe.mjs")
DOCS = ("CHARACTER_STANDARD.md", "LOOK_LIBRARY.md", "MISTAKES.md", "MODEL_KEYWORDS.md", "MODEL_STANDARD.md", "RULES_PACKET.md", "look_library.json", "effects.json")

# ───────────────────────── words that are ours alone ─────────────────────────
WORDS = [
    (r"C:/Users/Asus/[^\s\"'`)\]]*", ""), (r"[A-Z]:/(?:s6|backup|tmp)[^\s\"'`)\]]*", ""),
    (r"\s*\((?:owner|Dio)[^()\n]{0,80}\)", ""), (r"\bDio's own words\b", "the rule"), (r"\bDio's\b", "the maker's"), (r"\bDio\b", "the maker"),
    (r"(?i)\bthe \*{0,2}cons ?& ?coins\*{0,2}(?= (?:hindi )?channel)", "the"),
    (r"\bCONS & COINS\b", "MY CHANNEL"), (r"(?i)\bcons ?(?:&|and|-and-) ?coins(?:-sz)?\b", "the channel"), (r"(?i)segment ?zero\w*", "ORG"),
    (r"\bSZ(?=[0-9])", "M"), (r"\bSZ_", "ORG_"), (r"\bSZ\b", "ORG"), (r"szjudge_", "judge_"),
    (r"(?<![A-Za-z0-9])sz_(?=[a-z])", "org_"), (r"(?<![A-Za-z0-9_])sz/", "org/"), (r"([\"'])sz\1", r"\1org\1"), (r"\bsz-(?=[a-z*])", "org-"), (r"\bsz\.ours", "org.ours"), (r"sfx/sz\b", "sfx/org"),
    (r"\bsz_\b", "org_"), (r"\bpipeline(?=[./])", "desk"), (r"\bfrom pipeline import", "from desk import"), (r"\bpython -m pipeline\b", "python -m desk"),
    (r"\bshorts-bot(?:-local)?\b", "studio"), (r"GEMINI_API_KEY", "YOUR_OWN_KEY"),
]
WORDS = [(re.compile(a), b) for a, b in WORDS]
SOUND = (".wav", ".mp3", ".opus", ".ogg", ".m4a", ".flac")
LEAKS = re.compile(r"\bDio(?![a-z])|Asus|(?i:outrichguy|DioEnterRight)|\b[D-Z]:[/\\](?!/|shorts\\my-channel)\w|(?i:\b[\w.+-]+@(?:gmail|googlemail|outlook|hotmail|yahoo|icloud|proton)\.\w+)|\b(?:ghp_|gho_|github_pat_|hf_|AIza|sk-ant-|xox[bp]-)\w{10,}|(?i:cons ?& ?coins|consandcoins|segment ?zero|shorts-bot)|C:/Users|(?<![A-Za-z0-9_])(?:sz_[a-z]|sz/|SZ_|SZ\d)|\bpipeline[./]|GEMINI_API_KEY|FREELLM|OAUTH_TOKEN|gemini_tts|"
                   r"YT_REFRESH|IG_PAGE|\bREEL (?:SPOTS|·)|reel_(?:script|director|menu|check)|\"style\": \"reel\"")

OWN = Path.home() / "shorts-bot-local" / "private_names.txt"      # more names that must never go out, one a line; the file stays on the maker's PC and is never committed
OWN_NAMES = re.compile("|".join(re.escape(x.strip()) for x in OWN.read_text(encoding="utf-8").splitlines() if x.strip()) or r"(?!)", re.IGNORECASE) if OWN.exists() else re.compile(r"(?!)")


PACKED = re.compile(r"([A-Za-z0-9+/]{200,}={0,2})")      # a 3D shape, a picture or a font packed as letters: "/sz/" in there is data, not our word (28 Dec: six shapes of the library were broken for every buyer)


def clean(t: str) -> str:
    return "".join(x if i % 2 else _words(x) for i, x in enumerate(PACKED.split(t)))


def _words(t: str) -> str:
    t = t.replace("\\n", "\\n\x01")      # a word after an escaped line break is a word too
    for a, b in WORDS:
        t = a.sub(b, t)
    return t.replace("\x01", "")


def name(p: str) -> str:
    return re.sub(r"(^|/)sz_", r"\1org_", p).replace("sfx/sz/", "sfx/org/")


class Skill:
    def __init__(self, sid: str, out: Path):
        self.id, (self.who, self.lang), self.dir = sid, SKILLS[sid], out / sid
        self.studio = self.dir / "studio"
        self.other = "en" if self.lang == "hi" else "hi"

    # ── writing ──
    def text(self, rel: str, t: str) -> None:
        p = self.dir / name(rel)
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(t, encoding="utf-8", newline="\n")

    def put(self, src: Path, rel: str, edit=None) -> None:
        p = self.dir / name(rel)
        if src.suffix not in TEXT or src.name.endswith("package-lock.json"):
            p.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(src, p)
            return
        t = src.read_text(encoding="utf-8")
        if edit:
            t = edit(t)
        if src.suffix == ".py":
            t = ast.unparse(ast.parse(t)) + "\n"      # no comments: they tell our own history
        self.text(rel, clean(t))

    def tree(self, src: Path, rel: str, keep=lambda r: True) -> None:
        for f in sorted(src.rglob("*")):
            r = f.relative_to(src).as_posix()
            if f.is_file() and "__pycache__" not in r and keep(r):
                self.put(f, f"{rel}/{r}")


GONE = {"voice": ("_synthesize_gemini", "_synthesize_edge", "_synthesize_kokoro", "synthesize", "kokoro_fit", "pace_wpm"), "sz_voice": ("zonos_ready", "zonos_line", "speak_zonos", "gemini_take", "speak_gemini", "_audio_in", "GEMINI_API", "ZONOS")}      # engines with a key or a build of their own


def without(t: str, names: tuple) -> str:
    tree = ast.parse(t)
    tree.body = [n for n in tree.body if getattr(n, "name", None) not in names and not (isinstance(n, ast.Assign) and getattr(n.targets[0], "id", None) in names)]
    return ast.unparse(tree)


def swap(t: str, *pairs) -> str:
    """Exact replacements that must be there: a changed source stops the build instead of shipping something half patched."""
    for a, b in pairs:
        if a not in t:
            raise SystemExit(f"build: not found in the source any more: {a[:90]!r}")
        t = t.replace(a, b)
    return t


# ───────────────────────── the engine files one language needs ─────────────────────────
IMP = re.compile(r"""(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s+)(['"`])(\.{1,2}/[^'"`$?]+)""")


def bare(t: str) -> str:
    return re.sub(r"(^|[^:'\"\\])//.*$", r"\1", re.sub(r"/\*.*?\*/", "", t, flags=re.DOTALL), flags=re.MULTILINE)


def episode_files(lang: str) -> dict[str, Path]:
    """What an episode can import, by its path in the episode."""
    v = {p.relative_to(ENGINE).as_posix(): p for p in ENGINE.rglob("*") if p.is_file()}
    for d, s in [("lib", "lib"), *((d, f"lib/{lang}/{d}") for d in ("props", "cast", "sets")), *([("sets", "sets")] if lang == "hi" else [])]:
        if (OURS / s).exists():
            v |= {f"{d}/{f.name}": f for f in (OURS / s).iterdir() if f.suffix == ".js"}
    return v


def engine_needed(lang: str) -> set[str]:
    """English: the whole engine. Hindi: the engine's own parts and what our Hindi library and the light plans import, never the rest of the English library."""
    v = episode_files(lang)
    if lang == "en":
        return {n for n in v if ENGINE in v[n].parents}
    mods = ast.literal_eval(re.search(r"^MODULES = (\[.*?\])", (OURS / "tools" / "look_film.py").read_text(encoding="utf-8"), re.DOTALL | re.MULTILINE)[1])
    todo = [n for n in v if ENGINE not in v[n].parents or (n.startswith(("core/", "kit/", "world/", "materials/")) or "/" not in n and n != "film.js")] + mods + ["cast/figure.js", "cast/acting.js", "cast/costumes.js", "cast/crowd.js"]
    seen: set[str] = set()
    while todo:
        n = todo.pop()
        if n in seen or n not in v:
            continue
        seen.add(n)
        if n.endswith(".js"):
            here = Path("/" + n).parent
            for m in IMP.finditer(bare(v[n].read_text(encoding="utf-8", errors="replace"))):
                parts: list[str] = []
                for x in (here / m[2]).as_posix().split("/"):
                    parts = parts[:-1] if x == ".." else parts if x in ("", ".") else [*parts, x]
                todo.append("/".join(parts))
    return {n for n in seen if ENGINE in v[n].parents}


# ───────────────────────── one skill ─────────────────────────
def desk(s: Skill) -> None:
    for m in DESK:
        edit = None
        if m == "director":
            edit = lambda t: swap(t, ('KIT = ROOT / ".claude" / "skills" / "animated-shorts-kit"\nBRAINS = KIT / "brains"', 'BRAINS = ROOT / "brain"'), ('/ "SKILL.md").read_text', '/ "RULES.md").read_text'),
                                  ('MISS_LOG = ROOT / "data" / "model_misses.jsonl"', 'MISS_LOG = ROOT / "model_misses.jsonl"'), ('os.getenv("SHORTS_SOUND_DB")', 'None'), ('os.environ["SHORTS_SOUND_DB"]', '""'),
                                  ('"claude")).lower()', f'"{s.who}")).lower()'))
        elif m == "film_judge":
            edit = lambda t: swap(t, ('"D:/sz_sound1v/venv/Scripts/python.exe"', '"python"'))
        elif m == "sz_sound":
            edit = lambda t: swap(t, ('LIB = ROOT / ".claude" / "skills" / "animated-shorts-kit" / "library"', 'LIB = ROOT / "sound"'))
        elif m == "look":
            edit = lambda t: swap(t, ('"C:/Users/Asus/shorts-bot-local/reel_ref/reference_channel"', '"none"'))
        elif m == "sz_voice":
            edit = lambda t: without(swap(t, ('{"zonos": speak_zonos, "edge": speak_edge, "kokoro": speak_kokoro, "gemini": speak_gemini}', '{"edge": speak_edge, "kokoro": speak_kokoro}'),
                                          (t.split('"""')[1], "The voice of a film, spoken line by line, with real word times. studio.py calls make().\n")), GONE["sz_voice"])
        elif m == "voice":
            edit = lambda t: without(t.replace(t.split('"""')[1], "Speaks a line with a free voice and finds its words. org_voice.py uses it."), GONE["voice"])
        s.put(ROOT / "pipeline" / f"{m}.py", f"studio/desk/{m}.py", edit)
    s.text("studio/desk/__init__.py", "")
    for f in ("common.py", "brain.py", "narration.py", "hear.py", "marks.py"):
        s.text(f"studio/desk/{f}", (SRC / f).read_text(encoding="utf-8"))
    s.text("studio/studio.py", (SRC / "studio.py").read_text(encoding="utf-8"))
    s.text("studio/requirements.txt", (SRC / "requirements.txt").read_text(encoding="utf-8"))
    s.text("studio/config.yaml", f"# The only settings. Change the two names below.\nskill: {s.id}\nlang: {s.lang}\ndirector: {{judge: {s.who}, maker: {s.who}}}\nchannel: {{name: My Channel, handle: \"@mychannel\"}}\nvideo: {{fps: 30}}\n")


PACKET = re.compile(r"<!-- packet:(\w+) -->\n(.*?)<!-- /packet -->", re.DOTALL)


def brains(s: Skill) -> None:
    who = f"{s.who}-{s.lang}"
    have = dict(PACKET.findall((KIT / "brains" / who / "SKILL.md").read_text(encoding="utf-8")))
    own = dict(PACKET.findall((SRC / "packets.md").read_text(encoding="utf-8")))
    use = {k: have[k] for k in ("sz_script", "sz_film", *(("sz_templates",) if s.who == "free" else ())) if k in have}
    craft = dict(PACKET.findall((SRC / "craft.md").read_text(encoding="utf-8")))
    use |= {f"sz_craft_{k}": craft[f"free_{k}"] for k in ("script", "camera", "film") if s.who == "free"}      # Claude reads the menu in desk/story_craft.py
    use |= {"sz_steps": own[f"steps_{s.who}"], "sz_sound": own["sound"]}
    use = {k: re.sub(r"\blib/(?:en|hi)/INDEX\.json", "org/ours/lib/INDEX.json", v) for k, v in use.items()}      # a skill has one library only
    use["sz_film"] = re.sub(r" ?Same rules as English: catalog modules or a copy of\s+the closest one\s+only", " A library thing or a copy of the closest one only", use["sz_film"].replace(" same engine and rules as English;", ""))
    if s.who == "claude":      # the rule allows 20 seconds, the brief said 5
        use["sz_script"] = swap(use["sz_script"], ("end at most 5 s later", "then at most 20 s more, and only while every line brings something new"))
    if s.who == "claude":      # the channel tells true stories only; a buyer may bring his own
        use = {k: swap(v, ("A true micro-history with a twist on", "A story, true or the buyer's own, with a twist on")) if k == "sz_script" else v for k, v in use.items()}
    if s.lang == "hi":      # how Hindi sounds; the channel's own page also carries caption rules of the old reels
        use["sz_script"] += "\n" + own["hindi"].strip()
    fmt = lambda d: "\n\n".join(f"<!-- packet:{k} -->\n{v.strip()}\n<!-- /packet -->" for k, v in d.items())
    s.text(f"studio/brain/{who}/RULES.md", clean(f"# Rules of the maker ({who})\n\n" + fmt(use)) + "\n")
    d = dict(PACKET.findall((KIT / "brains" / "director" / "SKILL.md").read_text(encoding="utf-8"))) | {"step_camera": own["step_camera"]}
    d["step_script"] = swap(d["step_script"], ("and 3-20 s after it;", "0-20 s before the end;"))      # half of the story shapes end on the payoff: a free judge refused the scripts that did what their plan said
    d["step_script"] = d["step_script"].strip() + "\n" + own["script_again"].strip()
    d["step_camera"] = d["step_camera"].strip() + "\n" + craft["judge_camera"].strip()
    assert "thumbnail and UPLOAD.md ready" in d["step_final"]
    d["step_final"] = d["step_final"].replace("thumbnail and UPLOAD.md ready", "title and thumbnail come later and are not asked here")
    for k in ("step_rough", "step_mid", "step_final"):
        d[k] = d[k].strip() + "\n" + own["film_faults"].strip()
    s.text("studio/brain/director/RULES.md", clean("# Rules of the judge\n\n" + fmt(d)) + "\n")


def library(s: Skill) -> None:
    lib, half = json.loads((OURS / "lib" / s.lang / "INDEX.json").read_text(encoding="utf-8")), OURS / "lib" / s.lang
    need = engine_needed(s.lang)
    vis = PACK / "plugin" / "skills" / "org-visual"
    s.tree(vis / "engine", "studio/org/pack/plugin/skills/org-visual/engine", lambda r: r in need)
    for d in ("look_pack", "references", "tools", *(("catalog", "templates", "stages") if s.lang == "en" else ("templates", "stages"))):
        s.tree(vis / d, f"studio/org/pack/plugin/skills/org-visual/{d}", lambda r: r not in ("nb.mjs", "look-targets.md", "feedback.md"))      # these two books send the reader to paid picture and voice services and to files that are not here
    for sk in ("org-setup", "org-story", "org-sound", "org-publish"):
        s.tree(PACK / "plugin" / "skills" / sk, f"studio/org/pack/plugin/skills/{sk}", lambda r: r not in ("SKILL.md", "references/connectors.md"))
    if s.lang == "en":      # studio.py library points to it
        s.put(vis / "CATALOG.md", "studio/org/pack/plugin/skills/org-visual/CATALOG.md")
    story = s.studio / "org/pack/plugin/skills/org-story/references/script.md"
    t = story.read_text(encoding="utf-8")
    near = "A lighthouse keeper switched off his own light on the stormiest night of the year."      # too near to a film that somebody else has made
    assert t.count(near) == 1, "the pack's story guide has changed: look at its first example again"
    story.write_text(t.replace(near, "A baker leaves his shop door wide open every single night."), encoding="utf-8", newline="\n")
    s.put(PACK / "LICENSE.txt", "LICENSE.txt")
    s.put(PACK / "CREDITS.txt", "CREDITS.txt")
    # ours: the helpers of the engine and this language's things only
    for f in sorted((OURS / "lib").glob("*.js")):
        s.put(f, f"studio/org/ours/lib/{f.name}")
    s.tree(half, f"studio/org/ours/lib/{s.lang}", lambda r: r != "INDEX.json" and not r.endswith(("_demo.js", "_test.js", "swatch_aged.js", "see_inside_show.js")) and not r.startswith("cast/proof/"))
    s.tree(OURS / "lib" / "tex", "studio/org/ours/lib/tex")
    ward = s.studio / "org/ours/lib/hi/sets/hospital_ward.js"
    lamp = "await import('../props/grocery_part.js').catch(() => null)"
    if s.lang == "hi" and lamp in (w := ward.read_text(encoding="utf-8")):      # the lamp over the board is a part of the English grocery: a file that is not there ends the drawing of the whole film. Without it until the ward has its own lamp
        ward.write_text(w.replace(lamp, "null"), encoding="utf-8", newline="\n")
    if s.lang == "hi":      # every film starts from the engine's film.js; the engine's own one is an English story
        s.text("studio/org/pack/plugin/skills/org-visual/engine/film.js", (SRC / "film_start_hi.js").read_text(encoding="utf-8"))
        s.tree(OURS / "sets", "studio/org/ours/sets", lambda r: not r.endswith("_demo.js"))
    here = lambda p: (s.dir / "studio" / name(clean(p))).exists()
    s.text("studio/org/ours/lib/INDEX.json", json.dumps({"about": f"The only library of this skill ({s.lang}).", "entries": [dict(e, path=clean(e["path"])) for e in lib["entries"] if e["path"].startswith("sz/") and here(e["path"])]}, ensure_ascii=False, indent=1))
    m = json.loads((OURS / "models" / "INDEX.json").read_text(encoding="utf-8"))
    m["entries"] = [e for e in m["entries"] if here(e["module"])]
    for e in m["entries"]:      # our proof folders and the GLB copies are not shipped, a film uses the .js; a build that is not saved yet keeps its row as it is, so that desk/director.py facts() leaves it out
        if (ROOT / str(e.get("glb") or "none")).is_file() or not str(e.get("proof", "")).startswith("sz/ours/models/proof/"):
            e.pop("glb", None)
            e.pop("proof", None)
    s.text("studio/org/ours/models/INDEX.json", clean(json.dumps(m, ensure_ascii=False, indent=1)))
    s.put(OURS / "models" / "MODELS.md", "studio/org/ours/models/MODELS.md", lambda t: "> Building a thing goes by guide/new_thing.md: `python studio.py thing`.\n\n" + book(t))
    s.tree(OURS / "models" / "quality_refs", "studio/org/ours/models/quality_refs")
    s.tree(OURS / "look_frames", "studio/org/ours/look_frames")


def book(t: str) -> str:
    """The workshop's own programs are not in the skill: a buyer's AI that reads their commands would run them. One command does it here."""
    t = re.sub(r"(?ms)^```\n(?:python [^\n]*(?:model_lib\.py|pipeline\.director)[^\n]*\n)+```\n", "`python studio.py thing` (guide/new_thing.md) runs all of it.\n", t).replace("pack acting.md", "the engine's cast/acting.js")
    t = re.sub(r"python -m (?:pipeline|desk)\.look plan <episode>", "python studio.py look <video> --plan", t)
    return re.sub(r"(?:PYTHONUTF8=1 )?(?:python|node|bash) (?:-m (?:pipeline|desk)\.\w+|(?:sz|org)/ours/tools/[\w.]+|tools/(?:cast|bat|model|spares)\w*\.\w+)[^`\n|]*", "python studio.py thing ...", t)


def rules(s: Skill) -> None:
    for t in TOOLS:
        edit = None
        if t == "add-ours.mjs":
            edit = lambda x: swap(x, ("path.join(OURS, '..', '..', 'toon2d', 'fonts', 'Poppins-ExtraBold.ttf')", "path.join(OURS, 'fonts', 'Poppins-ExtraBold.ttf')"))
        elif t == "sz_rules.py":
            edit = lambda x: x.replace("sz/ours/requirements-sz.txt", "requirements.txt")
        elif t == "thumb.py":
            edit = lambda x: swap(x, ('"toon2d/fonts/Poppins-ExtraBold.ttf"', '"sz/ours/fonts/Poppins-ExtraBold.ttf"'), ('ROOT / "toon2d" / "fonts"', 'ROOT / "sz" / "ours" / "fonts"'))
        s.put(OURS / "tools" / t, f"studio/org/ours/tools/{t}", edit)
    for t in ("render_gpu.mjs", "soft.mjs"):
        s.put(OURS / "gpu" / t, f"studio/org/ours/gpu/{t}")
    note = "> What things and people must look like. Building one goes by guide/new_thing.md: `python studio.py thing`.\n\n"
    for d in DOCS:
        edit = None
        if d == "MISTAKES.md":      # how our own bot went wrong is no buyer's business
            edit = lambda t: "# Mistakes already made\n\nRead at the start of every video. `check` names what catches each one.\n\n" + re.sub(r" \| where: [^|]*(?=\|)", " ", re.sub(r"(?m)^- .*\| kind: process:.*\n", "", t[t.index("## "):]))
        elif d == "RULES_PACKET.md":
            keep = "VOICE: 160-185 words a minute" if s.lang == "hi" else "VOICE: 230-250 words a minute"
            edit = lambda t: re.sub(r"VOICE: 230-250 wpm \(stock English\), 160-185 wpm \(private English narrator or Hindi\)", keep, t if s.lang == "hi" else re.sub(r"(?s)<!-- packet:sz-rules-hi -->.*?<!-- /packet:sz-rules-hi -->\n?", "", t))
        elif d in ("CHARACTER_STANDARD.md", "MODEL_STANDARD.md", "LOOK_LIBRARY.md"):
            edit = lambda t: note + book(t)
        s.put(OURS / d, f"studio/org/ours/{d}", edit)
    s.put(ROOT / "toon2d" / "fonts" / "Poppins-ExtraBold.ttf", "studio/org/ours/fonts/Poppins-ExtraBold.ttf")
    s.put(ROOT / "toon2d" / "fonts" / "OFL-Poppins.txt", "studio/org/ours/fonts/OFL-Poppins.txt")
    for f in sorted((OURS / "variety").glob("*.json")):
        raw = f.read_text(encoding="utf-8").replace("Cons & Coins", "@yourchannel")      # the buyer's own line
        raw = re.sub(r"Render a clean still \(nocap=1&s=2\), measure the boxes of hero and prop, run sz/ours/tools/thumb\.py: it does the layout\.", "Write thumb.json (guide/package.md): studio.py package does the layout.", raw)
        if s.lang == "en":
            raw = re.sub(r" ?\(Hindi[ :][^()]*\)", "", re.sub(r" ?In Hindi[^.\"]*\.", "", raw)).replace(", English (Hindi):", ":")
            raw = re.sub(r"(\d+/\d+) \(\d+/\d+\)", r"\1", raw)
        d = json.loads(raw)
        if "options" in d:      # one language only: its options, its worked examples
            d["options"] = {k: dict(o, worked={s.lang: o["worked"][s.lang]} if isinstance(o.get("worked"), dict) and s.lang in o["worked"] else o.get("worked")) for k, o in d["options"].items() if s.lang in (o.get("langs") or [s.lang])}
        s.text(f"studio/org/ours/variety/{f.name}", clean(json.dumps(d, ensure_ascii=False, indent=1)))
    for f in sorted((OURS / "examples").glob(f"{s.lang}*.json")):
        s.put(f, f"studio/org/ours/examples/{f.name}")
    for t in ("lib_test", "stage_fixture"):
        s.tree(OURS / "tests" / t, f"studio/org/ours/tests/{t}")
    s.put(ROOT / "sz" / "ws" / "package.json", "studio/org/ws/package.json")
    s.put(ROOT / "sz" / "ws" / "package-lock.json", "studio/org/ws/package-lock.json")


def sound(s: Skill) -> None:
    lib = KIT / "library"
    s.put(lib / "SOUND_INDEX.json", "studio/sound/SOUND_INDEX.json")
    s.put(lib / "SOUND_LICENCES.md", "studio/sound/SOUND_LICENCES.md")
    idx = json.loads((lib / "SOUND_INDEX.json").read_text(encoding="utf-8"))
    for row in [*idx["music"].values(), *idx["sfx"].values()]:
        s.put(lib / row["file"], f"studio/sound/{row['file']}")
    for f in ("mixkit.json", "music_texture.json"):
        s.put(OURS / "sound" / f, f"studio/org/ours/sound/{f}")
    s.tree(OURS / "sound" / "approved", "studio/org/ours/sound/approved")
    s.text("studio/org/ours/sound/voices.json", (SRC / "voices.json").read_text(encoding="utf-8"))


def words(s: Skill) -> None:
    """SKILL.md, setup.py and the guide, with the blocks of this skill: <!-- only:free --> ... <!-- /only -->."""
    pick = lambda t: re.sub(r"<!-- only:([\w,]+) -->\n(.*?)<!-- /only -->\n?", lambda m: m[2] if {s.who, s.lang} >= set(m[1].split(",")) else "", t, flags=re.DOTALL)
    v = {"LOOKARG": "" if s.who == "free" else " --anchor look_frames/<the light you want>", "ID": s.id, "LANG": "Hindi" if s.lang == "hi" else "English", "WHO": "Claude" if s.who == "claude" else "a free model"}
    fill = lambda t: re.sub(r"\{\{(\w+)\}\}", lambda m: v[m[1]], pick(t)).replace("<!-- LANGCODE -->", s.lang)
    s.text("SKILL.md", fill((SRC / "SKILL.md").read_text(encoding="utf-8")))
    s.text("setup.py", (SRC / "setup.py").read_text(encoding="utf-8"))
    for f in sorted((SRC / "guide").glob("*.md")):
        if (t := fill(f.read_text(encoding="utf-8"))).strip():      # a guide for the other kind of skill stays out
            s.text(f"guide/{f.name}", t)


def leaks(s: Skill) -> list[str]:
    out = [f"a voice or sound that is not in the sound index: {f.relative_to(s.dir).as_posix()}" for f in s.dir.rglob("*") if f.suffix.lower() in SOUND and not f.relative_to(s.dir).as_posix().startswith(("studio/sound/", "studio/org/ours/sound/approved/"))]
    out += [f"a file of a person's own voice: {f.relative_to(s.dir).as_posix()}" for f in s.dir.rglob("*") if f.suffix.lower() in SOUND and re.search(r"(?i)narrat|clone|my_voice|zonos|speaker|\bvo\b", f.stem)]
    for f in s.dir.rglob("*"):
        if f.is_file() and f.suffix in TEXT and f.name != "package-lock.json" and not re.fullmatch(r"(?i)(?:LICENSE|CREDITS|.*\.license)\.txt", f.name):      # the licence texts name their owner and go in as they are
            t = f.read_text(encoding="utf-8", errors="replace")
            if s.who == "free" and f.name in ("free_run.py", "start_free_models.sh"):      # the two names under which any free gateway is found; no other file may know them
                t = re.sub(r"\bFREELLM_(?:BASE_URL|API_KEY)\b", "gateway", t)
            if f.suffix == ".js":
                t = PACKED.sub("packed", t)      # letters of a packed shape are no words (clean() leaves them alone); every other file is read whole
            out += [f"{f.relative_to(s.dir).as_posix()}:{t.count(chr(10), 0, m.start()) + 1}: {t[max(0, m.start() - 30):m.end() + 40]!r}" for m in LEAKS.finditer(t) if not ("outrichguy" in m[0].lower() and "OUTRICHGUY" in t.upper() and re.search(r"(?i)private \| one authorized|org/pack/", t[:200] + t[-900:] + f.as_posix()))]
            out += [f"{f.relative_to(s.dir).as_posix()}: a private name" for _ in OWN_NAMES.finditer(t)][:3]
            if s.other in re.findall(r"ours/lib/(en|hi)/", t) and f.suffix in (".json", ".js"):
                out.append(f"{f.relative_to(s.dir).as_posix()}: names the other language's library")
    out += [f"other language's folder: {p}" for p in s.dir.rglob(s.other) if p.is_dir()]
    return out


def audit(s: Skill, out=print) -> int:
    """What the automation has and this built skill has not -> how many files nobody has decided about. The library is compared by its index, code and tools by name."""
    left = json.loads((SRC.parent / "left_out.json").read_text(encoding="utf-8"))
    known = set(left["gap"]) | {d + n + ("" if "." in n else ".py") for g in ("ours", "bench") for d, names in left[g].items() for n in names}
    shipped = lambda p: (s.dir / "studio" / name(clean(p))).exists()
    demo = re.compile(r"_demo\.js$")      # test scenes of the library, never shipped
    here = [p.as_posix() for d, k in (("pipeline", "*.py"), ("sz/ours/tools", "*.*"), ("sz/ours/lib", "*.js"), ("sz/ours", "*.json")) for p in sorted((ROOT / d).glob(k)) for p in [p.relative_to(ROOT)]]
    new = [p for p in here if p not in known and not shipped(p) and not (p.startswith("pipeline/") and shipped(p.replace("pipeline/", "desk/")))]
    lib = json.loads((OURS / "lib" / s.lang / "INDEX.json").read_text(encoding="utf-8"))["entries"]
    new += [f"library: {e['path']}" for e in lib if e["path"].startswith("sz/") and not shipped(e["path"]) and not demo.search(e["path"])]
    gone = [p for p in left["gap"] if not (ROOT / p).exists()]
    out(f"{s.id}: {len(here)} programs and {len(lib)} library things looked at; {len(left['gap'])} gaps known; {len(new)} new, undecided" + (f"; {len(gone)} named gaps are gone from the repo" if gone else ""))
    for p in new:
        out(f"  UNDECIDED {p}")
    return len(new)


NAMED = re.compile(r"(?<![\w<{*$])(?:\.{0,2}/)?(?:[\w.-]+/)*[A-Za-z_][\w-]*\.(?:py|mjs|sh|js|json|md|yml)\b")
ANY = {"three.js", "node.js", "x.js", "name.js"}      # words, not files


def there(s: Skill) -> tuple[set, str]:
    """(the names of all files of the skill, all its code: a file that a program writes later is named there)."""
    return ({p.name for p in s.dir.rglob("*") if p.is_file()}, "\n".join(p.read_text(encoding="utf-8", errors="replace") for d in ("desk", "org/ours/tools", "org/pack/plugin/skills/org-visual/tools")
                                                                           for p in (s.studio / d).glob("*.*") if p.suffix in (".py", ".mjs")) + (s.studio / "studio.py").read_text(encoding="utf-8"))


def ghosts(t: str, names: set, code: str) -> list[str]:
    """What a text names and nobody can find: a file that is neither in the skill nor written by one of its programs."""
    out = []
    for m in NAMED.finditer(t):
        n = m[0].rsplit("/", 1)[-1]
        if n not in names and n not in ANY and not (n.endswith((".json", ".md")) and re.search(rf"[\"'/]{re.escape(n)}[\"']", code)):
            out.append(m[0])
    return out


def books(s: Skill) -> list[Path]:
    return [s.dir / "SKILL.md", *sorted((s.dir / "guide").glob("*.md")), *sorted(s.studio.glob("brain/*/RULES.md")), *sorted((s.studio / "org/ours").glob("*.md")), *sorted((s.studio / "org/ours/models").glob("*.md"))]


def tidy(s: Skill) -> None:
    """The workshop's own books speak of files that stay in the workshop: the sentence that names one goes out (in a list with columns only the name). SKILL.md, the guides and the briefs are never touched:
    a ghost there is a mistake of ours and stops the build (--strict)."""
    names, code = there(s)
    for f in books(s):
        if "org/ours" not in f.relative_to(s.dir).as_posix():
            continue
        out = []
        for line in f.read_text(encoding="utf-8").split("\n"):
            if ghosts(line, names, code):
                if " | " in line:
                    for g in sorted(set(ghosts(line, names, code)), key=len, reverse=True):
                        line = line.replace(f"`{g}`", "the workshop's").replace(g, "the workshop's")
                else:
                    head = re.match(r"\s*(?:[-*>] |\d+\. |#+ )?", line)[0]
                    kept = [x for x in re.split(r"(?<=[.;:!?)])\s+", line[len(head):]) if not ghosts(x, names, code)]
                    if not kept:
                        continue
                    line = head + " ".join(kept)
            out.append(line)
        f.write_text("\n".join(out), encoding="utf-8", newline="\n")


def alone(s: Skill) -> None:
    """Free skills only: the runner that needs no AI program, and how it runs on GitHub."""
    if s.who != "free":
        return
    s.text("studio/free_run.py", (SRC / "free_run.py").read_text(encoding="utf-8"))
    image = re.search(r"(?m)^[^#\s]\S*@sha256:[0-9a-f]{64}$", (ROOT / "freellmapi.lock").read_text(encoding="utf-8"))[0]
    for f in ("free-video.yml", "start_free_models.sh", "start_local_model.sh"):
        s.text(f"github/{f}", (SRC / "github" / f).read_text(encoding="utf-8").replace("{{IMAGE}}", image))


def build(sid: str, out: Path) -> Skill:
    s = Skill(sid, out)
    if s.dir.exists():
        shutil.rmtree(s.dir)      # only ever a folder this program made (out/<skill id>)
    for step in (desk, brains, library, rules, sound, words, alone, tidy):
        step(s)
    return s


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--out", type=Path, default=ROOT / "out" / "skills")
    ap.add_argument("--only", choices=tuple(SKILLS))
    ap.add_argument("--zip", action="store_true")
    ap.add_argument("--strict", action="store_true", help="the join after main: a program or thing of the automation that is neither shipped nor decided about (left_out.json) fails the build")
    a = ap.parse_args()
    jobs = [(sid, a.out, a.zip, a.strict) for sid in ([a.only] if a.only else SKILLS)]
    with ProcessPoolExecutor(len(jobs)) as pool:
        bad = [found for text, found in pool.map(one, jobs) if not print(text) and found]
    return int(bool(bad))


def one(job: tuple) -> tuple[str, int]:
    sid, out, zipped, strict = job
    s = build(sid, out)
    told: list[str] = []
    new = audit(s, told.append)
    names, code = there(s)
    for f in books(s):
        if lost := sorted(set(ghosts(f.read_text(encoding="utf-8"), names, code))):
            told.append(f"  NAMES WHAT IS NOT THERE {f.relative_to(s.dir).as_posix()}: {', '.join(lost)[:200]}")
            new += len(lost)
    files, found = [f for f in s.dir.rglob("*") if f.is_file()], leaks(s)
    if zipped and not found:
        shutil.make_archive(str(s.dir), "zip", s.dir.parent, s.dir.name)
    return "\n  ".join([f"{sid}: {sum(f.stat().st_size for f in files) / 1e6:.0f} MB, {len(files)} files, {len(found)} leaks", *found[:30], *told[:40]]), len(found) + (new if strict else 0)


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main())
