"""The free path, live: a FREE model writes five scripts in three categories and chooses each film's look (1f4). Runs on GitHub
(.github/workflows/test-freellm.yml, input looks) where FreeLLMAPI is; makes no video, posts nothing.

  python sz/ours/tools/look_live.py out/look_live [scripts.json]     with scripts.json (a finished run): its scripts stay (one with findings goes back to the writer), the looks are planned again
                                                      -> scripts.json: per film the script, its scene, the rounds it took, the findings left, the LOOK PLAN

Each script goes the way of every free script: director.write_step (free brief, another worked example each time), the free-work template check and the
story rules, at most MAX_ROUNDS_FREE fix rounds. Then the LOOK PLAN: three looks by code, the model chooses one. A passed film's look counts as posted for the next.
"""

from __future__ import annotations

import importlib.util
import json
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))

CAST = ("hero", "old", "fireman", "engineer", "showman", "tycoon", "stoker", "mayor", "aviator", "nurse", "captain", "guard")
PROPS = ("lamp", "bucket", "cashbox", "basket", "kettle")
FILMS = [("syrup", "heist", "the thieves who drained Quebec's maple syrup reserve, barrel by barrel, and filled the barrels with water"),
         ("world-cup", "heist", "the football World Cup trophy stolen from a stamp show in London in 1966, and Pickles, the dog who found it under a hedge"),
         ("koepenick", "scam", "the shoemaker who put on a second-hand captain's uniform, took command of ten soldiers in the street and emptied a town's cash box (Koepenick, 1906)"),
         ("microwave", "invention", "the engineer whose chocolate bar melted in his pocket beside a radar tube, and the oven that came out of it"),
         ("tea-bag", "invention", "the tea merchant who sent samples in little silk bags, and the customers who dropped the whole bag into the pot")]

FACTS = {   # what the sources agree on (read 16 Dec 2026): the writer tells only these as fact, the judge checks the script against them
    "syrup": (["Quebec's maple syrup reserve stood in a rented warehouse in Saint-Louis-de-Blandford, Canada, in 2011 and 2012", "the syrup was kept in white metal barrels of about 270 kilos, stacked high and inspected once a year",
               "the thieves rented another part of the same warehouse, so they came and went without notice", "they drained the syrup out of the barrels over months, then filled barrels with water or left them empty",
               "the syrup was sold on to buyers who did not know where it came from", "in July 2012 an inspector climbed a stack of barrels and nearly fell: a barrel he expected to be heavy was empty",
               "nearly 3,000 tonnes were gone, 9,571 barrels, worth about 18 million Canadian dollars", "police arrested 17 men in December 2012"], ["The Canadian Encyclopedia", "Wikipedia: Great Canadian Maple Syrup Heist"]),
    "world-cup": (["in March 1966 the World Cup trophy was shown at a stamp exhibition in Westminster Central Hall, London", "it was stolen from the public display on 20 March 1966", "a week later, on 27 March 1966, David Corbett walked his dog Pickles in south London",
                   "the dog sniffed at a garden hedge; there lay a parcel wrapped in newspaper, and the trophy was inside", "England hosted the World Cup that summer", "the dog got a silver medal from the National Canine Defence League"], ["Wikipedia: 1966 theft of the Jules Rimet Trophy", "history.co.uk: Pickles the dog"]),
    "koepenick": (["on 16 October 1906 the shoemaker Wilhelm Voigt, just out of prison some months before, dressed as a Prussian captain", "he stopped a group of soldiers in the street and they obeyed the uniform", "he took them to the town hall of Koepenick near Berlin and had the mayor arrested",
                   "he took the money of the town treasury: 4,002 marks and 37 pfennigs", "he ordered the soldiers to keep holding the town hall, walked to the railway station and left by train", "he was caught soon after, went to prison, was pardoned by the Kaiser and became a folk hero"],
                  ["berlin.de: Hauptmanngeschichte", "Wikipedia: Wilhelm Voigt"]),
    "microwave": (["Percy Spencer was a radar engineer at the company Raytheon in the United States, in 1945", "standing near a running magnetron, the tube that makes radar waves, he found the candy bar in his pocket melted", "he tested an egg next; it burst its shell",
                   "Raytheon filed a patent for cooking with microwaves in October 1945", "the first oven, the Radarange of 1947, was nearly six feet tall, weighed about 750 pounds and was cooled with water", "Spencer got a bonus of two dollars for it"], ["history.com: microwave oven invention", "Lemelson-MIT: Percy Spencer"]),
    "tea-bag": (["the tea merchant Thomas Sullivan of New York sent tea samples to customers in June 1908", "to save money he put a few pinches of loose leaves in small silk pouches", "the customers were meant to pour the leaves into the pot; they dropped the whole pouch into hot water",
                 "customers asked for more tea in bags, and Sullivan began to sell it so", "the story is told everywhere but thinly documented, and other people had patents for tea bags before him", "tea bags were made in masses only from the First World War on"], ["Smithsonian Magazine: Who Invented the Tea Bag", "Guinness World Records: First teabags"]),
}

TASK = """Write the script of a true story for a 45 second Short: {topic}.
FACTS (the sources say these; tell nothing else as a fact, nothing stronger, and let no two sentences contradict each other):
- {facts}
Niche: {niche}. "models" lists every vehicle, special machine and story building the sentences show: {{"what", "kind", "traction", "year", "region", "module": "build"}}. Answer with ONE JSON object, no other text:
{{"lang": "en", "niche": "{niche}", "mood": [one to three moods], "lines": [{{"id": "l1", "text": "...", "shows": ["..."]}} ... exactly 12 lines, l1 to l12],
 "plant": {{"line": "l4", "object": "<a thing named in l4's shows>"}}, "twist": "<line id>", "payoff": {{"line": "<l10 to l12>", "object": "<the same thing>"}}, "models": [...],
 "scene": {{"cast": ["<first person>", "<second person>"], "prop": "<prop>", "lines": ["...", "...", "...", "..."]}}}}
"scene" is the story's key moment as four short spoken sentences of 8 to 10 words each, two people and one thing: 1 the first person lifts the prop off a crate, 2 hands it to
the second person, 3 the second person stands it on another crate, 4 a last sentence about the prop with a sting. Cast from: {cast}. Prop from: {props}."""


def rules():
    spec = importlib.util.spec_from_file_location("sz_rules", ROOT / "sz" / "ours" / "tools" / "sz_rules.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


HINT = " (put the payoff in line 11 or 12, and the twist in line 7 to 10: change the story's order, not only the numbers)"


def findings(s: dict, ep: Path, R) -> list[str]:
    """What the script step would send back: the free-work template, the story rules, and the scene's own form."""
    from pipeline import director

    ep.mkdir(parents=True, exist_ok=True)
    (ep / "lines.json").write_text(json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")
    (ep / "design.md").write_text("look test", encoding="utf-8")
    out = [f"{f['what']}: {f['fix']}" for f in director.template_check(s, "en")]
    rep = R.Report(ep)
    R.RUN["story"](ep, rep)
    if not out and s.get("lines"):      # the timing rules on an estimated timeline, as the script step checks them
        import look_film

        (ep / "timeline.json").write_text(json.dumps(look_film.timeline([(x["id"], x["text"]) for x in s["lines"]]), ensure_ascii=False), encoding="utf-8")
        R.RUN["voice"](ep, rep)
    out += [f"{r['rule']}: {r['detail']}" + (HINT if r["rule"] in ("payoff tail", "twist position") else "") for r in rep.rows if not r["ok"]]
    sc = s.get("scene") if isinstance(s.get("scene"), dict) else {}
    cast, ls = sc.get("cast") or [], sc.get("lines") or []
    if "shows" in sc:      # a scene in a staging of lib/stagings.js: written by hand with its own proofs, not the handover form below
        return out
    if len(cast) != 2 or len(set(cast)) != 2 or not set(cast) <= set(CAST):
        out.append(f"scene cast must be two different names of: {', '.join(CAST)}")
    if sc.get("prop") not in PROPS:
        out.append(f"scene prop must be one of: {', '.join(PROPS)}")
    if len(ls) != 4 or not all(isinstance(x, str) and 7 <= len(x.split()) <= 11 for x in ls):
        out.append("scene lines must be four sentences of 8 to 10 words: " + str([len(str(x).split()) for x in ls]))
    return out


def fix(task: str, s: dict, bad: list[str]) -> str:
    return task + "\n\nYOUR LAST ANSWER:\n" + json.dumps(s, ensure_ascii=False) + "\n\nFIX EXACTLY THESE, keep the rest:\n- " + "\n- ".join(bad[:12])


def main(out: Path, old: Path | None = None) -> int:
    out.mkdir(parents=True, exist_ok=True)
    os.environ["SZ_LOOK_HISTORY"] = str((out / "look_history.json").resolve())   # its own history, never the channel's
    from pipeline import brain, common, director, freellm, look

    common.DATA = out / "data"          # the token ledger of a test run stays out of data/
    common.DATA.mkdir(exist_ok=True)
    R, done = rules(), []
    recs = {r["slug"]: r for r in json.loads(old.read_text(encoding="utf-8"))} if old else {}
    before = {k: r["script"] for k, r in recs.items()}
    for slug, niche, topic in FILMS:
        brain._FREE["budget"] = None    # one video's call budget per film
        task = TASK.format(topic=topic, niche=niche, facts="\n- ".join(FACTS[slug][0]), cast=", ".join(CAST), props=", ".join(PROPS))
        rec: dict = {"slug": slug, "niche": niche, "topic": topic, "rounds": 0, "findings": ["no answer"], "script": None}
        ask = task
        for rnd in range(director.MAX_ROUNDS_FREE + 1):
            if rnd == 0 and slug in before:          # a recorded script: kept as it is, or sent back with what is still wrong in it
                s = before[slug]
                bad = findings(s, out / "episodes" / slug, R) + list(recs[slug].get("judge") or [])      # "judge" = what the director's judge wants changed
                rec.update(findings=bad, script=s, writer="recorded")
                print(f"{slug} recorded: {len(bad)} findings", *bad[:6], sep="\n  ", flush=True)
                if not bad:
                    break
                ask = fix(task, s, bad)
                continue
            try:
                text, rec["writer"] = director.write_step("script", ask, "en", primary="free", claude=None, niche=niche)
                s = freellm.extract_json(text)
                bad = findings(s, out / "episodes" / slug, R)
            except Exception as e:  # noqa: BLE001 - a broken answer is a round, not the end of the test
                s, bad = rec["script"], [f"the answer could not be used: {str(e)[:200]}"]
            rec.update(rounds=rnd, findings=bad, script=s)
            print(f"{slug} round {rnd}: {len(bad)} findings", *bad[:6], sep="\n  ", flush=True)
            if not bad:
                break
            ask = fix(task, s, bad)
        if rec["script"]:
            rec["script"].update(facts=FACTS[slug][0], sources=FACTS[slug][1])
        if recs.get(slug, {}).get("judge") and recs[slug].get("plan"):      # a script sent back by the judge keeps its filmed key scene and its look
            rec["script"]["scene"], rec["plan"] = before[slug]["scene"], recs[slug]["plan"]
            look.remember(slug, rec["plan"], None, "free")
        elif rec["script"] and not rec["findings"]:
            lib = look.library()
            if "shows" not in rec["script"]["scene"]:       # the form asks for two people and one thing: that is the handover
                lib["staging"] = {"handover": lib["staging"]["handover"]}
            plan = look.plan_look(rec["script"], slug, None, "free", choose=director._free_only, lib=lib)
            rec["plan"] = plan
            look.remember(slug, plan, None, "free")
            print(f"{slug} look ({plan['by']}):", look.ids(plan), flush=True)
        done.append(rec)
        (out / "scripts.json").write_text(json.dumps(done, ensure_ascii=False, indent=1), encoding="utf-8")
    ok = sum(not r["findings"] for r in done)
    print(f"{ok} of {len(done)} free scripts passed the script step")
    return 0 if ok == len(done) else 1


if __name__ == "__main__":
    sys.exit(main(Path(sys.argv[1] if len(sys.argv) > 1 else "out/look_live"), Path(sys.argv[2]) if len(sys.argv) > 2 else None))
