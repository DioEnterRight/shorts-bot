"""The free skills, live (1f5): a FREE model writes ten true stories (sz/ours/tests/variety_live/stories.json, five English, five Hindi), each from its own VARIETY PLAN, and
packs them (title, description). Runs on GitHub (.github/workflows/test-freellm.yml, input variety) where FreeLLMAPI is; makes no video, posts nothing.

  python sz/ours/tools/variety_live.py out/variety_live [slug ...]     -> runs.json: per film the plan, script, title, description, the rounds and what was still wrong;
                                                                       sheet.md: what each film did at every step, side by side

A film goes the way of every free film: plan (code offers three, the model picks one) -> script with the plan in its brief -> story, voice, template and variety checks, at most
MAX_ROUNDS_FREE fix rounds -> title and description -> the same checks. A film that passed counts as posted: the next ones must keep away from it. History of its own, never the channel's.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(Path(__file__).resolve().parent))
STORIES = ROOT / "sz" / "ours" / "tests" / "variety_live" / "stories.json"

SCRIPT = """Write the {language} script of a true story for a 45 second Short: {topic}
FACTS (the sources say these; tell nothing else as a fact, nothing stronger, and let no two sentences contradict each other):
- {facts}
Niche: {niche}. Follow the VARIETY PLAN: it sets the number of lines, the line of the plant and the place of the twist. {words}
"models" lists every vehicle, special machine and story building the sentences show: {{"what", "kind", "traction", "year", "region", "module": "build"}}. "cast" lists the people on screen by role.
Answer with ONE JSON object, no other text:
{{"lang": "{lang}", "niche": "{niche}", "mood": [one to three moods], "lines": [{{"id": "l1", "text": "...", {roman}"shows": ["..."]}}, ...], "plant": {{"line": "<line id>", "object": "<a thing in that line's shows>"}},
 "twist": "<line id>", "payoff": {{"line": "<last or second-to-last line id>", "object": "<the same thing>"}}, "cast": ["<role>"], "models": [...]}}"""
WORDS = {"en": "172-188 words in all.", "hi": "120-139 words in all, spoken Hindi in Devanagari only; \"roman\" is the same line in Roman Hinglish, one word for each word."}


def own_words(plan: dict) -> str:
    """A structure with its own form has its own word count (variety.own_rules, already in the brief)."""
    from pipeline import variety

    o = variety.own(plan)
    return f"{o['words'][0]}-{o['words'][1]} words in all, spoken Hindi in Devanagari only; \"roman\" is the same line in Roman Hinglish, one word for each word. Add \"pauses\" and \"sums\" as STRUCTURE says." if o else ""


PACK = """The film is finished. Write its title and its description, exactly in the TITLE and DESC options of the VARIETY PLAN.
STORY: {topic}
FACTS: {facts}
SOURCES: {sources}
SCRIPT:
{script}
The description has these blocks, each its own paragraph, in the plan's order: story (without the twist), names (real names, place and year), facts (starts with "Sources:"), dramatised (one line with the
word "dramatised": what is staged), channel (one line about Cons & Coins), hashtags (three). {roman}Nothing that the facts do not say. Answer with ONE JSON object: {{"title": "...", "desc": "...\\n\\n..."}}"""


def findings(s: dict, plan: dict, ep: Path, R) -> list[str]:
    """What the director's script step sends back, in words."""
    import look_film

    from pipeline import director, variety

    (ep / "lines.json").write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
    (ep / "design.md").write_text("variety test", encoding="utf-8")
    lang = str(s.get("lang", "en"))
    out = [f"{f['what']}: {f['fix']}" for f in director.template_check(s, lang, planned=True, words=(variety.own(plan) or {}).get("words"))]
    rep = R.Report(ep)
    R.RUN["story"](ep, rep)
    if not out and s.get("lines"):
        (ep / "timeline.json").write_text(json.dumps(look_film.timeline([(x["id"], x["text"]) for x in s["lines"]]), ensure_ascii=False), encoding="utf-8")
        if lang == "en":            # the estimated timeline has English pace and no Roman words: the Hindi voice rules need the real voice
            R.RUN["voice"](ep, rep)
    out += [f"{r['rule']}: {r['detail']}" for r in rep.rows if not r["ok"] and r["rule"] != "design.md"]      # this test writes words only
    return out + [f"{f['what']}: {f['fix']}" for f in (variety.evidence(ep, "script", "free") or {}).get("fixes", [])]


def pack_findings(p: dict, plan: dict, lang: str) -> list[str]:
    from pipeline import variety

    made = {"script": {"lang": lang}, "title": str(p.get("title") or ""), "desc": str(p.get("desc") or "")}
    out = [f"no {k}" for k in ("title", "desc") if not made[k].strip()]
    return out + [f"{f['what']}: {f['fix']}" for f in [*variety.novelty(plan, made, None, "free", ("title", "desc"))["fixes"], *variety.off_plan(plan, made)] if f["kind"] != "variety:repeat"]


def rounds(ask: str, call, check, most: int, name: str) -> tuple[dict | None, list[str], int]:
    """ask -> answer -> check -> the same ask with what is still wrong, until it is right or the rounds are used up."""
    from pipeline import freellm

    task, best, bad = ask, None, ["no answer"]
    for n in range(most + 1):
        try:
            got = freellm.extract_json(call(task))
            bad, best = check(got), got
        except Exception as e:  # noqa: BLE001 - a broken answer is a round, not the end of the test
            bad = [f"the answer could not be used: {str(e)[:200]}"]
        print(f"{name} round {n}: {len(bad)} findings", *bad[:8], sep="\n  ", flush=True)
        if not bad:
            break
        task = ask + "\n\nYOUR LAST ANSWER:\n" + json.dumps(best, ensure_ascii=False) + "\n\nFIX EXACTLY THESE, keep the rest:\n- " + "\n- ".join(bad[:12])
    return best, bad, n


def sheet(done: list[dict]) -> str:
    from pipeline import variety

    m = variety.menus()
    out = ["# Ten free films side by side", "", "| step | " + " | ".join(f"{d['slug']} ({d['lang']})" for d in done) + " |", "|" + "---|" * (len(done) + 1)]
    for s in variety.STEPS:
        out.append(f"| {s} | " + " | ".join(m[s].get(variety.ids(d["plan"]).get(s), {}).get("what", "(set by the structure)").replace("|", "/") for d in done) + " |")
    out.append("| first line | " + " | ".join(((d["script"] or {}).get("lines") or [{}])[0].get("text", "-") for d in done) + " |")
    out.append("| title written | " + " | ".join((d["pack"] or {}).get("title", "-") for d in done) + " |")
    out.append("| still wrong | " + " | ".join(str(len(d["findings"])) for d in done) + " |")
    return "\n".join(out) + "\n"


def main(out: Path, only: list[str], free=None) -> int:
    out.mkdir(parents=True, exist_ok=True)
    for k in ("VARIETY", "LOOK"):
        os.environ[f"SZ_{k}_HISTORY"] = str((out / f"{k.lower()}_history.json").resolve())
    import look_live

    from pipeline import brain, common, director, free_story, variety

    common.DATA = out / "data"          # the token ledger of a test run stays out of data/
    common.DATA.mkdir(exist_ok=True)
    free, R, done = free or director._free_only, look_live.rules(), []
    for st in json.loads(STORIES.read_text(encoding="utf-8")):
        if only and st["slug"] not in only:
            continue
        slug, lang, ep = st["slug"], st["lang"], out / "episodes" / st["slug"]
        ep.mkdir(parents=True, exist_ok=True)
        brain._FREE["budget"] = None    # one video's call budget per film
        plan = variety.plan_episode(ep, lang, "free", {k: st[k] for k in ("niche", "mood", "topic")}, choose=free)
        ask = SCRIPT.format(language="Hindi" if lang == "hi" else "English", lang=lang, topic=st["topic"], niche=st["niche"], facts="\n- ".join(st["facts"]), words=own_words(plan) or WORDS[lang], roman='"roman": "...", ' if lang == "hi" else "")
        write = lambda t, lang=lang, st=st, plan=plan: director.write_step("script", t, lang, primary="free", claude=None, free=free, niche=st["niche"], variety_plan=plan)[0]
        s, bad, n = rounds(ask, write, lambda j: [] if j.get("lines") else ["no lines"], 2, slug)      # any whole script first
        if s and not bad:
            s, bad, n = free_story.improve(s, ask, st["facts"], lang, lambda t: free(t), lambda j, plan=plan, ep=ep: findings(j, plan, ep, R), director.MAX_ROUNDS_FREE, slug)
        pack, pbad, pn = None, ["no script"], 0
        if s:
            ask = variety.brief(plan, "final", lang) + "\n\n" + PACK.format(topic=st["topic"], facts=" ".join(st["facts"]), sources=", ".join(x["name"] for x in st["sources"]),
                                                                               script="\n".join(str(x.get("text", "")) for x in s.get("lines") or []), roman="Write both in Roman Hinglish. " if lang == "hi" else "")
            pack, pbad, pn = rounds(ask, free, lambda j, plan=plan, lang=lang: pack_findings(j, plan, lang), director.MAX_ROUNDS_FREE, f"{slug} title and description")
        rec = {"slug": slug, "lang": lang, "niche": st["niche"], "plan": plan, "script": s, "pack": pack, "rounds": [n, pn], "findings": bad + pbad}
        if not rec["findings"]:
            variety.remember(slug, lang, plan, {"script": s, "title": pack["title"], "desc": pack["desc"], "caption": plan["caption"]["p"], "slot": plan["slot"]["p"]["ist"]}, "free")
        done.append(rec)
        (out / "runs.json").write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
        (out / "sheet.md").write_text(sheet(done), encoding="utf-8")
    ok = sum(not d["findings"] for d in done)
    print(f"{ok} of {len(done)} free films passed the script and packaging checks (code only: the judge comes after)")
    return 0 if ok == len(done) else 1


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "out/variety_live"), sys.argv[2:]))
