"""How alike are the films at every step of pipeline/variety.py, the free models' against Claude's? Prints the table behind sz/ours/variety/limits.json.

  python sz/ours/tools/variety_same.py            the table, about half a minute, reads only
  python sz/ours/tools/variety_same.py --write    also writes limits.json from the same numbers

Two groups that are never mixed: the KIT videos (posted, history.json: only the first line, the title and the slot are kept there) and the Segment Zero
SCRIPTS (whole lines.json). English and Hindi are never mixed either. A film is in a group once: other versions of the same story are the real repeats
that the limits are tried on. Every distance is step_distance() of pipeline/variety.py.
"""

from __future__ import annotations

import hashlib
import itertools
import json
import math
import random
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import variety as V

LOCAL = Path("C:/Users/Asus/shorts-bot-local/proof")
KIT = "a9454a86"      # origin/main of 23 December 2026: 335 videos, 199 with their writer. (data/history.json of the main checkout stops on 3 December: 139 videos, 4 with their writer.)
STORIES = ("syrup", "world-cup", "koepenick", "microwave", "tea-bag")
MIN_FILMS = 15        # Claude films in one language that a measured limit needs (set before the script numbers were seen, with their count known)
SHUFFLES = 300        # the scripts have no posting order: the last ten are drawn this often
STORY_BOUND = ("angle", "place")      # the true story decides these: a stopped film cannot be repaired by writing it again
ONLY_ONE = {"cast": "no script on this PC has a cast list", "caption": "no film has a caption.json yet", "thumb": "no thumbnail of a posted video or film on this PC",
            "music": "one Claude film (train robbery) in versions", "cues": "one Claude film (train robbery) in versions", "desc": "one Claude description (train robbery); history.json keeps none"}


# ───────────────────────── the films ─────────────────────────
READ: dict[str, str] = {}


def _load(path: Path):
    if not path.exists():
        READ[str(path)] = "missing, n = 0"
        return None
    raw = path.read_bytes()
    READ[str(path)] = hashlib.sha1(raw).hexdigest()[:8]
    return json.loads(raw.decode("utf-8"))


def _script(path: Path, slug: str) -> dict | None:
    d = _load(path)
    return next((x["script"] for x in (d if isinstance(d, list) else [d] if d else []) if x.get("slug") == slug), None)


def _sigs(scripts: dict) -> dict:
    return {k: V.signature({"script": s}) for k, s in scripts.items() if s}


def scripts() -> dict:
    """{group: {story: signature}}. Who wrote it: free = "writer": "free" of 15 December, or the same text recorded; claude = rewritten by a Claude helper from
    a source on 22 and 23 December (REPORT.md of 2026-12-21_look1f4, STATE_NOW.md), the train robbery, and the worked examples (commit 4931d671)."""
    r = LOCAL / "2026-12-21_look1f4"
    run1 = {s: _script(LOCAL / "2026-12-15_look1f4" / "free_scripts_run1.json", s) for s in STORIES}
    free = {s: _script(r / "round2" / ("scripts_koepenick.json" if s == "syrup" else "scripts_syrup_repaired.json"), s) for s in STORIES}
    made = {s: _script(r / "round3" / f"{s}.json", s) for s in STORIES if s != "koepenick"}
    made["koepenick"] = _script(ROOT / "sz/ours/tests/look_scenes/scripts.json", "koepenick")
    made["train-robbery"] = _load(ROOT / "sz/ours/sound/films/en/lines.json") or _load(ROOT / "sz/ws/episodes/train-robbery/lines.json")
    ex = {lang: {e["id"]: e["script"] for e in (_load(ROOT / f"sz/ours/examples/{lang}.json") or {}).get("examples", [])} for lang in ("en", "hi")}
    again = {s: run1[s] for s in STORIES if run1[s] and free[s] and [x["text"] for x in run1[s]["lines"]] != [x["text"] for x in free[s]["lines"]]}
    return {"free": _sigs(free), "free, other version": _sigs(again), "claude": _sigs({**ex["en"], **made}), "claude hi": _sigs(ex["hi"])}


def kit() -> list[dict]:
    """The posted videos in their order: {brain, lang, slot, title, hook, sig}."""
    got = subprocess.run(["git", "show", f"{KIT}:data/history.json"], cwd=ROOT, capture_output=True, check=False)
    READ[f"git {KIT}:data/history.json"] = hashlib.sha1(got.stdout).hexdigest()[:8] if got.returncode == 0 else "missing, n = 0"
    out = []
    for x in json.loads(got.stdout.decode("utf-8"))["videos"] if got.returncode == 0 else []:
        s = V.signature({"script": {"lines": [{"id": "l1", "text": x["hook_line"]}]}, "title": x["title"]})
        out.append({"brain": x.get("brain"), "lang": x["language"], "slot": str(x.get("slot"))[11:16], "title": x["title"], "hook": x["hook_line"], "created": x["created"],
                    "sig": {"hook": s["hook"], "title": s["title"]}})
    return sorted(out, key=lambda x: x["created"])


# ───────────────────────── the measures ─────────────────────────
def pct(v: list[float], p: float) -> float:
    return sorted(v)[min(len(v) - 1, int(p * len(v)))] if v else float("nan")


def share(v: list[float], need: float) -> float:
    return sum(x < need for x in v) / len(v) if v else float("nan")


def nearest(step: str, sigs: list[dict]) -> list[float]:
    """Each film's distance to the nearest of the ten before it: what the gate looks at."""
    have = [s[step] for s in sigs if s.get(step)]
    return [min(V.step_distance(step, have[i], b) for b in have[max(0, i - V.WINDOW):i]) for i in range(1, len(have))]


def nearest_any_order(step: str, sigs: list[dict]) -> list[float]:
    """The same for films without an order: every film after ten others, drawn SHUFFLES times (only full windows where there are enough films)."""
    have, rnd, out = [s[step] for s in sigs if s.get(step)], random.Random(1), []
    d = {(i, j): V.step_distance(step, have[i], have[j]) for i, j in itertools.permutations(range(len(have)), 2)}
    for _ in range(SHUFFLES):
        for i in range(len(have)):
            others = [j for j in range(len(have)) if j != i]
            if others:
                out.append(min(d[i, j] for j in rnd.sample(others, min(V.WINDOW, len(others)))))
    return out


def pair_test(step: str, free: list[dict], claude: list[dict], n: int = 1000) -> tuple[float, float, float]:
    """Mean distance of all pairs: free, Claude, and how often shuffled writers give the free films a mean this small (p)."""
    a = [s[step] for s in free if s.get(step)] + [s[step] for s in claude if s.get(step)]
    k = sum(1 for s in free if s.get(step))
    if k < 2 or len(a) - k < 2:
        return float("nan"), float("nan"), float("nan")
    d = [[0.0] * len(a) for _ in a]
    for i, j in itertools.combinations(range(len(a)), 2):
        d[i][j] = d[j][i] = V.step_distance(step, a[i], a[j])

    def mean(ix):
        return sum(d[i][j] for i, j in itertools.combinations(ix, 2)) / (len(ix) * (len(ix) - 1) / 2)

    f, c, rnd, all_ = mean(range(k)), mean(range(k, len(a))), random.Random(0), list(range(len(a)))
    hits = 0
    for _ in range(n):
        rnd.shuffle(all_)
        hits += mean(all_[:k]) - mean(all_[k:]) <= f - c
    return f, c, (hits + 1) / (n + 1)


def floor2(v: float) -> float:
    return math.floor(v * 100 + 1e-9) / 100


def need(limit: float, work: str) -> float:
    return min(.95, limit * (V.STRICTER if work == "free" else 1))


# ───────────────────────── obvious repeats ─────────────────────────
def repeats(step: str, claude: list[dict], retold: list[tuple[dict, dict]]) -> list[float]:
    """Distances of films that ARE a repeat at this step, made from Claude's own films (angle and prop: also the real second versions of five stories)."""
    have, out = [s for s in claude if s.get(step)], []
    for s in have:
        a = s[step]
        if step == "hook":            # the same sentence about something else, with "in one night" behind it
            b = {**a, "form": [*a["form"], "in", "one", "_"]}
        elif step == "title":         # the same form, nothing else in common
            b = {**a, "topic": ["another"]}
        elif step == "structure":     # the same places for plant, twist and payoff, another last line
            b = {**a, "last": ["another"]}
        elif step == "tempo":         # every line, and every second line, one word longer or shorter in turn
            out += [V.step_distance(step, a, x) for x in tempo_repeats(a)]
            continue
        elif step == "voice":         # three other openers, one more comma in every third line
            b = {**a, "commas": a["commas"] + .33, "openers": ["zz", "yy", "xx", *a["openers"][3:]]}
        elif step == "place":         # the same kinds of place in the same country, one more place
            b = {**a, "kinds": [*a["kinds"], "another"]}
        elif step == "prop":          # the same hero object, nothing else in common
            b = {"hero": a["hero"], "shows": ["another"]}
        else:
            continue
        out.append(V.step_distance(step, a, b))
    if step in ("angle", "prop"):
        out += [V.step_distance(step, a[step], b[step]) for a, b in retold if a.get(step) and b.get(step)]
    return out


def tempo_repeats(a: dict) -> list[dict]:
    return [{"rhythm": [x + ((.08 if k % (2 * n) else -.08) if k % n == 0 else 0) for k, x in enumerate(a["rhythm"])]} for n in (1, 2)]


# ───────────────────────── Hindi ─────────────────────────
def in_menu(step: str, lang: str) -> list[tuple[str, dict]]:
    """The worked first lines or titles of a menu: written by Claude to be good and of different forms."""
    d = _load(ROOT / f"sz/ours/variety/{step}.json")
    return [(o, {"form": V.skeleton(e["good"]), "topic": V._content(e["good"])}) for o, v in (d or {}).get("options", {}).items() for e in v["worked"].get(lang, [])]


def nearest_in_menu(step: str, ex: list[tuple[str, dict]]) -> list[float]:
    """A good first line against ten good first lines of ten OTHER options."""
    rnd, opts, out = random.Random(1), sorted({o for o, _ in ex}), []
    for _ in range(3000 if len(opts) > V.WINDOW else 0):
        one = [rnd.choice([s for o, s in ex if o == k]) for k in rnd.sample(opts, V.WINDOW + 1)]
        out.append(min(V.step_distance(step, one[0], x) for x in one[1:]))
    return out


def hindi_hook(apart: dict) -> float:
    """The Hindi hook limit: the English one times the ratio of the two levels of good first lines from different options (hook.json)."""
    near = {lang: nearest_in_menu("hook", in_menu("hook", lang)) for lang in V.LANGS}
    lim = apart.get("hook", V.APART["hook"])
    return floor2(lim * pct(near["hi"], .1) / pct(near["en"], .1)) if near["en"] and near["hi"] else lim


def hindi(m: dict) -> list[str]:
    out, lim, near = ["Hindi hooks:"], m["apart"].get("hook", V.APART["hook"]), {}
    for lang in V.LANGS:
        ex = in_menu("hook", lang)
        near[lang] = nearest_in_menu("hook", ex)
        if near[lang]:
            out.append(f"- hook.json, {lang}, n = {len(ex)} good first lines, each against ten of other options: 10th percentile {pct(near[lang], .1):.3f}, stopped at {lim} {share(near[lang], lim):.0%}, "
                       f"at the free need {need(lim, 'free'):.3f} {share(near[lang], need(lim, 'free')):.0%}")
    if near.get("en") and near.get("hi"):
        own = floor2(lim * pct(near["hi"], .1) / pct(near["en"], .1))
        kits = [x["sig"] for x in m["kit"] if x["lang"] == "hi" and x["brain"] == "claude"]
        again = nearest("hook", kits)
        rep = repeats("hook", [{"hook": s} for _, s in in_menu("hook", "hi")], [])
        out.append(f"- Hindi limit {own} (the English limit times the ratio of the two 10th percentiles), free need {need(own, 'free'):.3f}: good lines stopped {share(near['hi'], own):.0%} / {share(near['hi'], need(own, 'free')):.0%}, "
                   f"the same form with a new end stopped {share(rep, own):.0%} / {share(rep, need(own, 'free')):.0%} (n {len(rep)}), Claude's posted Hindi hooks among themselves {share(again, own):.0%} (n {len(again)}, a real formula)")
        cross = [V.step_distance("hook", a, b) for _, a in in_menu("hook", "en") for _, b in in_menu("hook", "hi")]
        out.append(f"- an English and a Hindi first line are never closer than {min(cross):.2f} (n {len(cross)} pairs): the last ten films of the OTHER language tell nothing about a hook")
    out.append(f"- parts in the form of a good first line: English {sum(len(x['form']) for _, x in in_menu('hook', 'en')) / max(1, len(in_menu('hook', 'en'))):.1f}, Hindi {sum(len(x['form']) for _, x in in_menu('hook', 'hi')) / max(1, len(in_menu('hook', 'hi'))):.1f}")
    lv = {st: (pct(nearest_any_order(st, list(m["scripts"]["claude"].values())), .1), pct(nearest_any_order(st, list(m["scripts"]["claude hi"].values())), .1)) for st in m["rows"] if st not in ("title", "hook")}
    out.append("- 10th percentile of Claude's scripts, English / Hindi (n 6): " + ", ".join(f"{st} {a:.3f} / {b:.3f}" for st, (a, b) in lv.items()))
    lim = m["apart"].get("title", V.APART["title"])
    out.append("Hindi titles:")
    posted = [x["sig"]["title"] for x in m["kit"] if x["lang"] == "hi" and x["brain"] == "claude"]
    real = [tuple(V.signature({"title": x})["title"] for x in p) for p in HINDI_TITLES]
    for name, f, v in (("title", lambda a, b: V.step_distance("title", a, b), lim),):
        near_t = [min(f(posted[i], b) for b in posted[max(0, i - V.WINDOW):i]) for i in range(1, len(posted))]
        rep_t, ex = [f(a, b) for a, b in real], in_menu("title", "hi")
        rnd, opts = random.Random(1), sorted({o for o, _ in ex})
        good = []
        for _ in range(1500 if len(opts) > V.WINDOW else 0):
            one = [rnd.choice([s for o, s in ex if o == k]) for k in rnd.sample(opts, V.WINDOW + 1)]
            good.append(min(f(one[0], x) for x in one[1:]))
        out.append(f"- {name}, limit {v:.2f} / free {need(v, 'free'):.3f}: real repeats {', '.join(f'{x:.2f}' for x in rep_t)}, stopped {share(rep_t, v):.0%} / {share(rep_t, need(v, 'free')):.0%}; good titles of other options stopped {share(good, v):.0%} / {share(good, need(v, 'free')):.0%}; "
                   f"Claude's posted Hindi titles after ten Hindi ones: 10th percentile {pct(near_t, .1):.2f}, middle {pct(near_t, .5):.2f}, stopped {share(near_t, v):.0%} / {share(near_t, need(v, 'free')):.0%} (n {len(near_t)})")
    for lang in V.LANGS:
        ex = in_menu("title", lang)
        n = nearest_in_menu("title", ex)
        if n:
            out.append(f"- title.json, {lang}, n = {len(ex)} good titles, each against ten of other options: 10th percentile {pct(n, .1):.3f}, stopped at {lim} {share(n, lim):.0%}, at the free need {need(lim, 'free'):.3f} {share(n, need(lim, 'free')):.0%}")
    return out


# ───────────────────────── the limits ─────────────────────────
def structures() -> list[float]:
    """How far the beat orders of structure.json stand apart. Claude's own scripts are no yardstick there: 15 of 18 share the same places."""
    def sig(p):
        n = p["lines"][0]
        return {"lines": n, "plant": p["plant"][0] / n, "twist": round(sum(p["twist"]) / 2 * n) / n, "payoff": (n - p["payoff"] + 1) / n}

    ps = [sig(o["p"]) for o in V.menu_file("structure")["options"].values()]
    return [V.step_distance("structure", a, b) for a, b in itertools.combinations(ps, 2)]


def measure() -> dict:
    s, k = scripts(), kit()
    free, claude = list(s["free"].values()), list(s["claude"].values())
    retold = [(s["free"][t], s["claude"][t]) for t in s["free"] if t in s["claude"]] + [(s["free"][t], x) for t, x in s["free, other version"].items()]
    rows = {}
    for step in ("angle", "hook", "structure", "tempo", "voice", "prop", "place"):
        rows[step] = {"group": "scripts", "free_n": sum(bool(x.get(step)) for x in free), "claude_n": sum(bool(x.get(step)) for x in claude), "free": nearest_any_order(step, free),
                      "claude": nearest_any_order(step, claude), "pairs": pair_test(step, free, claude), "repeats": repeats(step, claude, retold)}
    kits = {}
    for step in ("hook", "title"):
        f, c = ([x["sig"] for x in k if x["brain"] == b and x["lang"] == "en"] for b in ("free", "claude"))
        kits[step] = {"group": "kit videos", "free_n": len(f), "claude_n": len(c), "free": nearest(step, f), "claude": nearest(step, c), "pairs": pair_test(step, f, c), "repeats": repeats(step, c, [])}
    rows["title"] = kits["title"]
    apart, why = {}, {}
    for step in V.APART:
        r = rows.get(step)
        few = f"n = {r['claude_n'] if r else 0}, needs {MIN_FILMS}"
        if step in ONLY_ONE or not r or r["claude_n"] < MIN_FILMS:
            why[step] = f"[A] starting value {V.APART[step]}: {ONLY_ONE.get(step) or few}"
            continue
        if step == "structure":
            d = structures()
            apart[step] = min(V.APART[step], floor2(min(d) / V.STRICTER))
            why[step] = f"the menu decides: two different options of structure.json are at least {min(d):.3f} apart (n = {len(d)} pairs), so at the free need every other order passes and the same one does not. Claude's 18 scripts are no yardstick: most share one order"
            continue
        level = pct(r["claude"], .10)
        v = floor2(min(.95, level) / (V.STRICTER if step in STORY_BOUND else 1))
        apart[step] = v
        why[step] = (f"10th percentile of the distance to the nearest of ten other films by Claude = {level:.3f}" + (", divided by 1.25 so that free work needs this level and not more (the story decides this step)"
                     if step in STORY_BOUND else "") + f"; {r['group']}, English, n = {r['claude_n']} Claude"
                     + (", 12 of them worked examples and no posting order: weak" if r["group"] == "scripts" else ", 4 to 23 December 2026, in posting order; no Segment Zero title is among them"))
        if share(r["repeats"], need(v, "free")) < .5:
            why[step] += f". TOO LOOSE: Claude's own films hardly differ here, so it stops {share(r['repeats'], need(v, 'free')):.0%} of the obvious repeats at the free need; the distance needs work, not the number"
    if "hook" in apart and kits["hook"]["claude_n"] >= MIN_FILMS:
        why["hook"] += f"; the {kits['hook']['claude_n']} kit videos give {pct(kits['hook']['claude'], .10):.3f}"
    return {"rows": rows, "kits": kits, "kit": k, "scripts": s, "retold": retold, "apart": apart, "apart_hi": {"hook": hindi_hook(apart)}, "from": why}


def replay(kit_films: list[dict], apart: dict) -> dict:
    """The posted videos in their real order, each against the ten before it whoever made them, each at its own writer's limit."""
    out: dict = {}
    for step in ("hook", "title"):
        for i, x in enumerate(kit_films):
            if x["brain"] in ("free", "claude") and i:
                near = min(V.step_distance(step, x["sig"][step], y["sig"][step]) for y in kit_films[max(0, i - V.WINDOW):i])
                out.setdefault((step, x["brain"], x["lang"]), []).append(near < need(apart.get(step, V.APART[step]), x["brain"]))
    return out


def joint(claude: list[dict], apart: dict, work: str) -> float:
    """How many Claude scripts are stopped by at least one of the script steps, after ten others drawn at random."""
    rnd, lim, hits, n = random.Random(2), {**V.APART, **apart}, 0, 0
    steps = ("angle", "hook", "structure", "tempo", "voice", "prop", "place")
    d = {(i, j): {s: V.step_distance(s, claude[i][s], claude[j][s]) for s in steps if claude[i].get(s) and claude[j].get(s)} for i, j in itertools.permutations(range(len(claude)), 2)}
    for _ in range(SHUFFLES):
        for i in range(len(claude)):
            last = rnd.sample([j for j in range(len(claude)) if j != i], min(V.WINDOW, len(claude) - 1))
            hits += any(d[i, j].get(s, 9) < need(lim[s], work) for j in last for s in steps)
            n += 1
    return hits / n if n else float("nan")


def table(m: dict) -> str:
    out = ["| step | films (free / Claude) | mean distance free | Claude | p | nearest of ten: free p50 | Claude p10 / p50 | limit | free needs | Claude stopped | Claude's films at the free need | free stopped | repeats stopped (Claude / free need) |",
           "|" + "---|" * 13]
    rows = [(s, r) for s, r in m["rows"].items() if s != "title"] + [("hook", m["kits"]["hook"]), ("title", m["rows"]["title"])]
    for s, r in rows:
        lim = m["apart"].get(s, V.APART[s])
        a, b, (f, c, p) = need(lim, "claude"), need(lim, "free"), r["pairs"]
        out.append(f"| {s} ({r['group']}) | {r['free_n']} / {r['claude_n']} | {f:.2f} | {c:.2f} | {p:.3f} | {pct(r['free'], .5):.2f} | {pct(r['claude'], .1):.3f} / {pct(r['claude'], .5):.2f} | {lim}{'' if s in m['apart'] else ' [A]'} | {b:.2f} "
                   f"| {share(r['claude'], a):.0%} | {share(r['claude'], b):.0%} | {share(r['free'], b):.0%} | {share(r['repeats'], a):.0%} / {share(r['repeats'], b):.0%} (n {len(r['repeats'])}) |")
    return "\n".join(out)


REAL_TITLES = (("The Day America Banned Sliced Bread", "The Day America Banned Gold"), ("The Man Who Sold the Eiffel Tower", "The Man Who Sold the Brooklyn Bridge"),
               ("The Man Who Sold the Eiffel Tower", "The Man Who Sold an Imaginary Country"), ("The 'Was' Price That Never Existed", "The Company That Never Existed"),
               ("The Mortgage That Broke the World", "The Report Card That Broke Wall Street"), ("The Day Money Became Paper", "The Day Money Stopped Being Gold"),
               ("The Man Who Sold Smelly Paper Trees", "The Man Who Sold Painted Lead"), ("The Number That Doubles Your Money", "The Box That Doubled Your Price"))


HINDI_TITLES = (("Purani Rajai Wali", "Purani Saree Wali"), ("Pallet Wala", "Reflector Wala"), ("Khali Tin Dabba Wali", "Khali Plot Wala"), ("Flex Banner Wala", "Flex Wala"), ("Chai Patti Wali", "Chhat Wali"))


def report(m: dict) -> str:
    out, k, s = [table(m), ""], m["kit"], m["scripts"]
    out.append("Posted videos in their real order, each against the ten before it (whoever made them), at its own writer's limit:")
    for (step, brain, lang), v in sorted(replay(k, m["apart"]).items()):
        out.append(f"- {step}, {brain}, {lang}: {sum(v)} of {len(v)} stopped ({sum(v) / len(v):.0%})")
    old = [x["sig"] for x in k if x["brain"] is None and x["lang"] == "en"]
    out.append(f"Not used for the limits, English videos before 3 December (writer not recorded), n = {len(old)}: " + ", ".join(f"{st} {share(nearest(st, old), need(m['apart'].get(st, V.APART[st]), 'claude')):.0%} stopped" for st in ("hook", "title")))
    out.append("Real title repeats among the posted videos (distance; Claude needs " + f"{need(m['apart']['title'], 'claude'):.2f}, free {need(m['apart']['title'], 'free'):.2f}):" if "title" in m["apart"] else "Titles:")
    for a, b in REAL_TITLES:
        out.append(f"- {V.step_distance('title', *(V.signature({'title': t})['title'] for t in (a, b))):.2f}  {a} / {b}")
    tally = []
    for brain in ("free", "claude"):
        t = [x["sig"]["title"]["form"] for x in k if x["brain"] == brain and x["lang"] == "en"]
        same = sum(f[:1] == ["the"] and any(w in f[1:4] for w in ("that", "who")) for f in t)
        out.append(f"Titles of the form 'The X that / who ...', {brain}, en: {same} of {len(t)} ({same / max(1, len(t)):.0%})")
        tally += [same, len(t)]
    a, n, b, c = tally
    if n and c:       # Fisher's exact test, one side
        out.append(f"  as many or more for the free models by chance: p = {sum(math.comb(a + b, i) * math.comb(n + c - a - b, n - i) for i in range(a, min(n, a + b) + 1)) / math.comb(n + c, n):.4f}")
    hi = [x for x in k if x["lang"] == "hi" and x["brain"] == "claude"]
    if hi:
        f = [tuple(x["sig"]["hook"]["form"]) for x in hi]
        top = max(set(f), key=f.count)
        out.append(f"Hindi hooks by Claude: {f.count(top)} of {len(f)} have one and the same form: {' '.join(top)}; titles: {sum(x['sig']['title']['form'] == ['_'] for x in hi)} of {len(hi)} have no form at all")
    out += ["", *hindi(m), ""]
    plan = [tuple((x.get("structure") or {}).get(q) for q in ("lines", "plant", "twist", "payoff")) for x in s["claude"].values()]
    out.append(f"Claude's scripts that share the places of lines, plant, twist and payoff with another one: {sum(plan.count(x) > 1 for x in plan)} of {len(plan)}")
    start = {st: share(m["rows"][st]["claude"], V.APART[st]) for st in m["rows"]}
    out.append("The starting values would stop of Claude's own films: " + ", ".join(f"{st} {v:.0%}" for st, v in start.items()))
    slots = {b: sorted({x["slot"] for x in k if x["brain"] == b and x["slot"]}) for b in ("free", "claude")}
    out.append(f"Slots used: free {len(slots['free'])}, Claude {len(slots['claude'])} different upload times (no gate, none proposed)")
    for work in ("claude", "free"):
        out.append(f"Claude's {len(s['claude'])} scripts, stopped by at least one of the seven script steps at the {work} need: {joint(list(s['claude'].values()), m['apart'], work):.0%}")
    pool = [("f", *i) for i in s["free"].items()] + [("c", *i) for i in s["claude"].items()]
    now = [V.step_distance("angle", a["angle"], b["angle"]) for a, b in m["retold"]]
    non = [V.step_distance("angle", a[2]["angle"], b[2]["angle"]) for a, b in itertools.combinations(pool, 2) if a[1] != b[1]]
    if now and non:
        out.append(f"The same story told again, n = {len(now)}: angle {min(now):.2f} to {max(now):.2f}; different stories, n = {len(non)}: from {min(non):.2f}, 5th percentile {pct(non, .05):.2f}")
    both = [t for t in s["claude hi"] if t in s["claude"]]
    if both:
        w = [tuple(V.step_distance(x, s["claude"][t][x], s["claude hi"][t][x]) for x in ("angle", "prop")) for t in both]
        out.append(f"The same story in Hindi after the English one, n = {len(w)}: angle {min(x[0] for x in w):.2f} to {max(x[0] for x in w):.2f}, prop {min(x[1] for x in w):.2f} to {max(x[1] for x in w):.2f}: lines.json \"twin_of\" lets it pass")
    out += ["", "Read (first 8 of the sha1):", *(f"- {p}: {h}" for p, h in READ.items())]
    return "\n".join(out)


def main(argv: list[str]) -> int:
    m = measure()
    print(report(m))
    if "--write" in argv:
        if any("missing" in h for p, h in READ.items() if "sz\\ours\\sound" not in p and "sz/ours/sound" not in p):
            print("\nlimits.json NOT written: a source is missing")
            return 1
        d = {"about": "How far a film keeps from the same step of each of the last ten films (pipeline/variety.py, limits()). Measured by sz/ours/tools/variety_same.py --write; "
                      "free work needs 1.25 times the number, at most 0.95. A step marked [A] has too little data: it is not in \"apart\" and keeps the starting value of variety.APART.",
             "apart": m["apart"], "apart_hi": m["apart_hi"], "from": m["from"]}
        (V.MENUS / "limits.json").write_text(json.dumps(d, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
        print("\nwritten: sz/ours/variety/limits.json")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    raise SystemExit(main(sys.argv[1:]))
