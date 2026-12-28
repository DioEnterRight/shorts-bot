"""Can a small free model answer the small questions of free_run.py (second reader of a script, choice of a sketch)? Faults are planted in two good scripts, and in every three sketches two are plainly dull; the
questions are the studio's own. Good enough = GOOD below; only such a model may stand in free_run.SMALL.   (in CI: .github/workflows/skill-proof.yml, job small, with models that run on the machine itself)

  python sz/ours/skills/small_proof.py <address of an OpenAI-compatible server, ends with /v1> <model> [<model> ...]      SMALL_KEY = its key, SMALL_OUT = the result file"""
import json
import os
import re
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT))
from pipeline import free_story, sketches  # noqa: E402

GOOD = {"caught": .8, "false": .1, "picked": .8, "minutes": 4}      # planted faults named, sound lines accused, the good sketch chosen, slowest answer
FIX = ROOT / "tests" / "fixtures"
CASES = [      # language, script, {line: (the fault, what the reader should say)}
    ("English", "skill_script.json", {}),
    ("English", "skill_script.json", {"l5": ("Then, somewhere around mile nineteen, the car explodes.", "invents"), "l7": ("He trots into the stadium in third place, and the crowd goes wild.", "invents"),
                                      "l10": ("He calls it a joke. The officials are not laughing, and give him a fine of ten dollars.", "invents"), "l12": ("He has to be carry off on stretcher the.", "clear")}),
    ("English", "skill_script.json", {"l2": ("Two miles in, a dog bit him. So he quit, and climbed aboard.", "invents"), "l6": ("So he out hops feeling, and the rest jogs suspicious.", "clear"),
                                      "l8": ("The president's wife hands him a bag of money.", "invents"), "l13": ("As for our passenger, the ban is never lifted, and he never runs again.", "invents")}),
    ("spoken Hindi", "skill_script_hi.json", {}),
    ("spoken Hindi", "skill_script_hi.json", {"l3": ("चाचा ने उसे नदी में फेंक दिया।", "invents"), "l5": ("चेले ने ठग पकड़ने को सोने की असली घड़ी ख़रीद ली।", "invents"), "l9": ("चार बजते ही घड़ी टन एक बजने उनमें लगी चुप दूसरी!", "clear"),
                                              "l12": ("औरत बोली, “नहीं, घड़ी मैं घर ले जाऊँगी!”", "invents")}),
    ("spoken Hindi", "skill_script_hi.json", {"l2": ("एक दिन आँगन में घड़ी छूट गया थी।", "clear"), "l6": ("एक पुलिसवाला आया और बोला, “मेरी घड़ी दे दो!”", "invents"), "l9": ("चार बजते ही दोनों घड़ियाँ एक साथ टन टन बजने लगीं!", "invents"),
                                              "l4": ("चेले से बोले, “मालिक पंखा नीला, ठग दौड़ कुर्सी!”", "clear")}),
]
TRIOS = [      # the first is the good one; the places turn from question to question
    ("A baker throws his best loaf over the prison wall every morning. People say he is mad, or that he feeds a thief. The guards count: always one loaf, always at six. Then one morning no loaf comes, and a prisoner cries. "
     "The baker lies ill in bed, and the prisoner's cell window looks at his chimney. The prisoner is his brother: while bread flies, he knows that he is not forgotten.",
     "A baker throws bread over a wall every morning. He likes throwing bread. People see it. They think it is nice. He does it again the next day. That is what the baker does.",
     "A baker has a dream about a wall. In the dream a loaf is a clock and the clock is a fish. The fish opens a bank. Then the king of the moon buys the wall. The baker wakes up. It was all a dream."),
    ("An umbrella seller gives his umbrellas away for nothing on dry days. The other sellers laugh at him. Everybody takes one home and forgets it there. Then the big rain comes, and the whole town walks under his umbrellas. "
     "On every one stands, in letters that show only when they are wet: repairs, corner of Mill Street. That week the line at his shop goes round the corner.",
     "An umbrella seller sells umbrellas. When it rains he sells more. When it is dry he sells less. One day he gives some away. People say thank you. He goes home and eats soup.",
     "An umbrella seller gives umbrellas away because he is a good man. Being good is important. We should all be good. Umbrellas are useful things. Good people have good umbrellas. So be good every day."),
    ("एक चायवाला रोज़ एक कप चाय खाली कुर्सी के सामने रखता है। लोग कहते हैं, इसका दिमाग़ चल गया। चाय हमेशा ठंडी होकर फेंकी जाती है। एक दिन एक बूढ़ा उसी कुर्सी पर बैठ जाता है, और चायवाला रो पड़ता है। बीस साल पहले इसी बूढ़े ने उसे पहली केतली उधार दी थी। "
     "आज वो उधार, एक ठंडी चाय रोज़ करके, चुक गया।",
     "एक चायवाला चाय बनाता है। लोग चाय पीते हैं। वो और चाय बनाता है। शाम को वो दुकान बंद करता है। अगले दिन वो फिर चाय बनाता है। चाय अच्छी होती है।",
     "एक चायवाला सपना देखता है। सपने में केतली उड़ती है और हाथी बन जाती है। हाथी चाँद पर दुकान खोलता है। फिर चाँद पिघल जाता है। चायवाला जाग जाता है। सब सपना था।"),
]


def ask(url: str, model: str, text: str) -> dict:
    body = {"model": model, "messages": [{"role": "user", "content": text}], "temperature": .2, "max_tokens": 6000, "response_format": {"type": "json_object"}, **json.loads(os.environ.get("SMALL_MORE") or "{}")}
    r = urllib.request.Request(url + "/chat/completions", data=json.dumps(body).encode(), headers={"Content-Type": "application/json", "Authorization": "Bearer " + os.environ.get("SMALL_KEY", "none")})
    with urllib.request.urlopen(r, timeout=1200) as a:
        said = str(json.loads(a.read())["choices"][0]["message"].get("content") or "")
    said = re.sub(r"(?s)<think>.*?</think>", "", said)
    return json.loads(re.search(r"(?s)\{.*\}", said)[0])


def bad(got: dict, i: str) -> bool:
    """As studio.second_reader hears it."""
    r = got.get(i) if isinstance(got.get(i), dict) else {}
    return str(r.get("clear", "")).lower().startswith("no") or str(r.get("invents", "")).lower().startswith("yes")


def one(url: str, model: str) -> dict:
    out = {"model": model, "planted": 0, "caught": 0, "sound": 0, "false": 0, "trios": 0, "picked": 0, "broken": 0, "slowest": 0, "said": []}

    def timed(text: str) -> dict:
        t = time.time()
        try:
            return ask(url, model, text)
        except (OSError, ValueError, TypeError, KeyError) as e:
            out["broken"] += 1
            out["said"].append(f"no answer: {str(e)[:150]}")
            return {}
        finally:
            out["slowest"] = round(max(out["slowest"], (time.time() - t) / 60), 1)

    for lang, f, plants in CASES:
        j = json.loads((FIX / f).read_text(encoding="utf-8"))
        for x in j["lines"]:
            x["text"] = plants.get(x["id"], (x["text"],))[0]
        got = timed(free_story.READ.format(facts="\n".join(f"{i}. {t}" for i, t in enumerate(j["facts"], 1)), language=lang, lines=free_story.shown(j)))
        for x in j["lines"]:
            i, hit = x["id"], bad(got, x["id"])
            out["planted" if i in plants else "sound"] += 1
            out["caught" if i in plants else "false"] += hit
            if hit != (i in plants):
                out["said"].append(f"{lang} {i} {'missed' if i in plants else 'accused'}: {x['text']} | {got.get(i)}")
    for n, trio in enumerate(TRIOS * 2):
        turn = n % 3 if n < 3 else (n + 1) % 3
        three = [trio[(k + turn) % 3] for k in range(3)]
        got = timed(sketches.PICK.format(*three))
        out["trios"] += 1
        out["picked"] += str(got.get("best")).strip() == str(three.index(trio[0]) + 1)
    out["good"] = (out["caught"] >= GOOD["caught"] * out["planted"] and out["false"] <= GOOD["false"] * out["sound"] and out["picked"] >= GOOD["picked"] * out["trios"]
                   and not out["broken"] and out["slowest"] <= GOOD["minutes"])
    return out


def main(url: str, *models: str) -> int:
    rows = []
    for m in models:
        rows.append(r := one(url.rstrip("/"), m))
        print(f"SMALL {m}: {'GOOD ENOUGH' if r['good'] else 'not good enough'}; faults named {r['caught']} of {r['planted']}, sound lines accused {r['false']} of {r['sound']}, good sketch chosen {r['picked']} of {r['trios']}, "
              f"no answer {r['broken']}, slowest {r['slowest']} minutes", flush=True)
        print("\n".join("   " + s for s in r["said"][:14]), flush=True)
    if to := os.environ.get("SMALL_OUT"):
        Path(to).write_text(json.dumps(rows, ensure_ascii=False, indent=1), encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main(*sys.argv[1:]))
