"""Do the story craft texts make better stories? The same maker writes the same six topics twice from the skill's own brief: once with the story craft in it, once with only that part taken out. A fresh reader who
knows nothing of this gets the two stories of a topic side by side, four times, the places changed; a story wins a topic when at least three of the four readings say so. The reader is asked what a viewer would say, never the
craft's own words.   (in CI: .github/workflows/skill-proof.yml, job craft)

  python sz/ours/skills/craft_proof.py org-claude-english|org-free-hindi <studio folder> <result folder> [new]
"""
import json
import os
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
OLD = ["a clock maker stops his own big clock every day at noon, and nobody in the small town knows why",
       "a tea seller finds a lost watch, and the watch brings him customers",
       "a postman brings an old woman an empty envelope every Friday, and she always thanks him",
       "a museum guard locks the door from the outside every night and throws the key into the river",
       "a barber asks his richest customer for the smallest price",
       "two brothers build a wall through the middle of their own house"]
NEW = ["a baker throws the best loaf of every morning over the wall of the prison", "a ferryman takes no money from people who are in a hurry", "a teacher gives the best mark to the only pupil who wrote nothing",
       "a farmer paints one of his white cows black every spring", "an umbrella seller gives his umbrellas away for nothing on dry days", "a rich woman buys the same broken chair at every market"]      # for a second round
HOW = ["--model", "claude-sonnet-5-6", "--effort", "medium", "--strict-mcp-config", "--disable-slash-commands", "--setting-sources", "", "--tools", "", "--max-turns", "2"]
ASK = """You watch many short story videos on your phone. Below are the narrations of two 45 second videos about the same subject, A and B. Read each once, as you would hear it. Judge the story only: not the length, not
the spelling, not which one sounds more literary.
stay = whose first two sentences keep you watching; guess = whose end you did NOT see coming and still find fair; clear = which one you understand at once on first hearing; retell = which one you would tell a friend;
better = which video you would rather have watched. Every answer is "A", "B" or "same". why = one short sentence.

A:
%s

B:
%s

Reply with ONLY JSON: {"stay": "", "guess": "", "clear": "", "retell": "", "better": "", "why": ""}"""
ASKED = ("stay", "guess", "clear", "retell", "better")
BRIEFS = """import json, sys
import studio as S
from desk import story_craft
out, topics = [], json.loads(sys.argv[1])
for i, topic in enumerate(topics):
    n = f"story{i}"
    sys.argv[1:] = ["new", n, "--topic", "my own made-up story: " + topic]
    S.main()
    ep = S.ep_of(n)
    sys.argv[1:] = ["brief", n, "script"]
    S.main()
    b = (S.work(ep) / "brief_script.md").read_text(encoding="utf-8")
    part = story_craft.SCRIPT + "\\n" + story_craft.VOICE if S.WHO == "claude" else S.desk().packets(f"{S.WHO}-{S.LANG}")["org_craft_script"].strip()
    assert b.count(part) == 1, "the brief does not hold the craft as it is"
    out.append({"with": b, "without": b.replace(part, "")})
(S.ROOT / "craft_briefs.json").write_text(json.dumps(out, ensure_ascii=False), encoding="utf-8")
"""


def claude(text: str) -> str:
    env = {**os.environ, "CLAUDE_CODE_DISABLE_CLAUDE_MDS": "1", "CLAUDE_CODE_DISABLE_AUTO_MEMORY": "1"}
    with tempfile.TemporaryDirectory() as d:
        p = subprocess.run([shutil.which("claude") or "claude", "-p", *HOW, "--output-format", "json"], input=text, cwd=d, env=env, check=False, capture_output=True, text=True, encoding="utf-8", timeout=900)
    j = json.loads(p.stdout)
    if j.get("is_error"):
        raise RuntimeError(str(j.get("result"))[:300])
    return j["result"]


def js(text: str) -> dict:
    return json.loads(text[text.index("{"): text.rindex("}") + 1])


def main(skill: str, home: str, out: str, topics: str = "") -> int:
    TOPICS = NEW if topics == "new" else OLD
    home, out = Path(home).resolve(), Path(out)
    out.mkdir(parents=True, exist_ok=True)
    py = next(p for p in (home / ".venv/bin/python", home / ".venv/Scripts/python.exe") if p.exists())
    (home / "craft_briefs.py").write_text(BRIEFS, encoding="utf-8")
    subprocess.run([str(py), "craft_briefs.py", json.dumps(TOPICS)], cwd=home, check=True, stdout=subprocess.DEVNULL, env={**os.environ, "PYTHONIOENCODING": "utf-8"})
    briefs = json.loads((home / "craft_briefs.json").read_text(encoding="utf-8"))
    if "free" in skill:
        from free_proof import LIKED

        from pipeline import freellm
        from pipeline.common import load_config

        cfg = load_config()
        cfg["freellm"].update(max_calls_per_video=60, models=[m for w in LIKED for m in freellm_models(freellm.settings(cfg)) if w in m.lower() and "lite" not in m.lower()][:12])
        budget = freellm.Budget(cfg)
        maker, side = lambda t: freellm.chat(cfg, [{"role": "user", "content": t}], budget), 1
    else:
        maker, side = claude, 3

    def write(job) -> tuple:
        i, kind = job
        t = briefs[i][kind] + "\n\nYou have no tools here. Answer with ONLY the JSON object of lines.json (design.md is not asked for now; \"design\": leave it out)."
        for _ in range(3):
            try:
                j = js(maker(t))
                return i, kind, "\n".join((f"{x['who']}: " if str(x.get("who") or "narr").lower() not in ("narr", "narrator") else "") + x["text"] for x in j["lines"]), j
            except (ValueError, KeyError, TypeError) as e:
                print(f"topic {i} {kind}: not usable ({str(e)[:80]}), once more", flush=True)
        return i, kind, "", {}

    with ThreadPoolExecutor(side) as pool:
        told = {(i, k): (t, j) for i, k, t, j in pool.map(write, [(i, k) for i in range(len(TOPICS)) for k in ("without", "with")])}
    pairs = [i for i in range(len(TOPICS)) if told[i, "with"][0] and told[i, "without"][0]]

    def read(job) -> tuple:
        i, first = job
        second = "without" if first == "with" else "with"
        a = js(claude(ASK % (told[i, first][0], told[i, second][0])))
        return i, {q: {"A": first, "B": second}.get(str(a.get(q)).strip().upper(), "same") for q in ASKED} | {"why": a.get("why"), "first": first}

    said: dict = {i: [] for i in pairs}
    with ThreadPoolExecutor(3) as pool:
        for i, a in pool.map(read, [(i, f) for i in pairs for f in ("with", "without") * 2]):
            said[i].append(a)
    count = {q: {"with": 0, "without": 0, "same": 0} for q in ASKED}
    for rows in said.values():
        for q in ASKED:
            most = [k for k in ("with", "without") if sum(r[q] == k for r in rows) >= 3]
            count[q][most[0] if most else "same"] += 1
    (out / f"{skill}.json").write_text(json.dumps({"skill": skill, "count": count, "pairs": [{"topic": TOPICS[i], "with": told[i, "with"][0], "without": told[i, "without"][0], "reader": said[i]} for i in pairs]},
                                                  ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"CRAFT {skill}: {len(pairs)} topics, " + "; ".join(f"{q}: with {c['with']}, without {c['without']}, same {c['same']}" for q, c in count.items()), flush=True)
    return 0 if len(pairs) >= 4 else 1


def freellm_models(f: dict) -> list[str]:
    import urllib.request

    with urllib.request.urlopen(urllib.request.Request(f["base_url"] + "/models?available=true", headers={"Authorization": "Bearer " + f["key"]}), timeout=60) as r:
        return [m["id"] for m in json.loads(r.read())["data"] if "gpt" not in m["id"].lower()]


if __name__ == "__main__":
    raise SystemExit(main(*sys.argv[1:5]))
