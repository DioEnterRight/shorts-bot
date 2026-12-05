#!/usr/bin/env python3
"""Validate an English-skill artifact. 'E code [beat N]: msg' / 'W ...'; exit 1 on errors.

python3 tools/validate.py script   script.json [--stage story] [--json]
python3 tools/validate.py publish  publish.json --script script.json
python3 tools/validate.py judge    judge.json
python3 tools/validate.py ideas    ideas.json
python3 tools/validate.py words    words.json --script script.json
python3 tools/validate.py timeline timeline.json --script script.json
"""

import json
import re
import sys

from common import PROFILES, PUNCT, SKILL, Report, check_schema, load, schema, tokens

CF = PROFILES["contamination_forbidden"]


def ref(rid):
    return {**PROFILES["family"], **PROFILES["references"][rid], "id": rid}


def has(text, phrase):
    return re.search(r"\b" + re.escape(phrase) + r"\b", text, re.IGNORECASE) is not None


def check_facts(doc, rep):
    central = [f for f in doc["facts"] if f.get("central")]
    if not central:
        rep.e("facts", "mark the claim the story stands on with central: true")
    for f in doc["facts"]:
        need = 2 if f.get("central") else 1
        hosts = set()
        for s in f["sources"]:
            host = re.sub(r"^https?://(www\.)?", "", s["url"]).split("/")[0].lower()
            if any(w in s["url"].lower() for w in PROFILES["weak_sources"]):
                rep.e("facts", f"weak source {host} for '{f['claim'][:50]}' — use a museum, university, encyclopedia, archive or established publication")
            if len(s["quote"].split()) > 25:
                rep.e("facts", f"quote from {host} is over 25 words")
            hosts.add(host)
        if len(hosts) < need:
            rep.e("facts", f"'{f['claim'][:60]}' needs {need} independent sources, has {len(hosts)}")


def check_names(doc, rep):
    """spec 5.1: important characters have names, are introduced as 'Name the Role' when they first appear, and important
    narrated actions say WHO acts (not a bare pronoun at the start of a line)"""
    named = {c["role"]: c for c in doc.get("cast", [])}
    hero = named.get("hero")
    if hero is not None and not hero.get("name"):
        rep.e("names", "the hero needs a name (cast[].name) - use the story's real name when it has one")
    told = set()
    for i, s in enumerate(doc["scenes"], 1):
        text = s.get("line") or s.get("line", "")
        low = text.lower()
        for r in s.get("people") or []:
            c = named.get(r)
            if not c or r in told:
                continue
            nm = (c.get("name") or "").strip()
            if nm and nm.split()[0].lower() in low:
                told.add(r)
            elif nm:
                (rep.e if r == "hero" else rep.w)("names", f"{r} appears here first: introduce them by name ('{nm} {c.get('title', 'the ' + r)}')", i)
                told.add(r)
            elif r != "hero":
                rep.w("names", f"give {r} a name (cast[].name) so the narration can say who acts", i)
                told.add(r)
        if (
            re.search(r"^(he|she|they|his|her|their|him)\b", low)
            and i > 1
            and not any((named[r].get("name") or "~").split()[0].lower() in low for r in named if named[r].get("name"))
        ):
            rep.w("names", "the line opens with a pronoun: name who acts", i)


def validate_script(doc, rep, stage="dressed"):
    check_schema(doc, schema("script"), rep)
    if rep.errors:
        return
    check_names(doc, rep)
    R = ref(doc["reference"])
    sc = doc["scenes"]
    wps = R["words_per_second"]
    words = [len(tokens(s["line"])) for s in sc]
    est = sum(words) / wps
    if not 0.85 * R["duration_s"] <= est <= 1.15 * R["duration_s"]:
        rep.e("length", f"~{est:.0f} s at {wps} words/s; {R['id']} runs {R['duration_s']} s (±15 %). Add or cut beats, never change speed")
    for i, w in enumerate(words, 1):
        if not R["beat_words"]["min"] <= w <= R["beat_words"]["max"]:
            rep.e("beat_words", f"{w} words; allowed {R['beat_words']}", i)
    slots = [s["slot"] for s in sc]
    if slots[0] != "hook":
        rep.e("slot", "first beat must be the hook", 1)
    for s in R["required_slots"]:
        if s not in slots:
            rep.e("slot", f"missing slot '{s}'")
    first = [slots.index(s) for s in R["slot_order"] if s in slots]
    if first != sorted(first):
        rep.e("slot_order", f"order must follow {R['slot_order']}")
    hook_words = len(tokens(sc[0]["line"]))
    if hook_words / wps > R["hook_s"] + 1.5:
        rep.e("hook", f"hook ~{hook_words / wps:.1f} s; {R['id']} hooks in {R['hook_s']} s")
    # 'You see,' reveal position
    t, ys = 0.0, None
    for s, w in zip(sc, words):
        if ys is None and re.search(r"\byou see\b", s["line"], re.IGNORECASE):
            ys = t
        t += w / wps
    if ys is None:
        rep.e("reveal", "the reveal must open with 'You see,'")
    elif abs(ys / t - R["you_see_frac"]) > 0.15:
        rep.e("reveal", f"'You see' lands at {ys / t:.0%} of the video; {R['id']} puts it at {R['you_see_frac']:.0%} (±15 %)")
    you = sum(len(re.findall(r"\byou(r)?\b", s["line"], re.IGNORECASE)) for s in sc)
    if R["person"] == "second" and you < 4:
        rep.e("person", f"{R['id']} is told to 'you' (second person); the script says 'you' {you} times")
    check_facts(doc, rep)
    roles = {c["role"] for c in doc["cast"]}
    for i, s in enumerate(sc, 1):
        lt = set(tokens(s["line"]))
        if s["emphasis"].strip(PUNCT) not in lt:
            rep.e("emphasis", f"'{s['emphasis']}' is not a word of the line", i)
        for p in s["people"]:
            if p not in roles:
                rep.e("people", f"'{p}' is not a cast role", i)
        for fld in ("line", "visual"):
            if re.search(CF["chars"], s[fld]):
                rep.e("contamination", f"{fld} has Devanagari or ₹ — English videos never use the Hindi look", i)
        for w in CF["words"]:
            if has(s["line"], w):
                rep.e("contamination", f"line uses '{w}'", i)
        for w in CF["cast_words"]:
            if has(s["visual"], w):
                rep.e("contamination", f"visual mentions '{w}' (Indian costume) — use the Western/global cast", i)
        for w in PROFILES["banned_phrases"]:
            if has(s["line"], w):
                rep.e("banned", f"line uses '{w}'", i)
        if "@outrichguy" in s["line"] or has(s["line"], "follow cons"):
            rep.e("outro", "the pipeline adds the outro", i)
        if s["light"] not in R["light"] + ["golden", "interior"] and s["light"] != "storm" and s["light"] not in R["light"]:
            rep.w("light", f"light '{s['light']}' is outside {R['id']}'s palette {R['light']}", i)
        if stage == "story":
            continue
        if not s.get("camera"):
            rep.e("camera", "every beat needs camera keys (the camera never holds still)", i)
        for c in s.get("camera", []):
            if c["at"].startswith("word:") and c["at"][5:].strip(PUNCT) not in lt:
                rep.e("camera", f"camera key at '{c['at']}' — not a word of this beat", i)
        max_cuts = max(2, R["transitions"]["cut"])
        if s.get("edit_in") == "cut" and sum(1 for x in sc if x.get("edit_in") == "cut") > max_cuts:
            rep.e("edit", f"more than {max_cuts} hard cuts for {R['id']}; use dissolves at place/time changes", i)
        if i > 1 and s["set"] != sc[i - 2]["set"] and s.get("edit_in") in (None, "none"):
            rep.e("edit", f"place changes ({sc[i - 2]['set']}→{s['set']}) without a dissolve/cut/whip", i)
        _per = {}
        for a in s.get("acting", []):
            _per[a["who"]] = _per.get(a["who"], 0) + (0 if a.get("at") == "start" else 1)
        for _w, _n in _per.items():
            if _n > 1:
                rep.e("acting", f"{_w} changes pose {_n} times; max 1 change per person per beat (a start pose + one change on the action word)", i)
        for a in s.get("acting", []):
            if a["who"] not in s["people"]:
                rep.e("acting", f"'{a['who']}' acts but is not in the shot", i)
        for o in s.get("overlays", []):
            if R["id"] != "EN1":
                rep.e("overlay", f"{R['id']} uses no floating overlays — put text in the world (diegetic_text)", i)
            if o["at"].startswith("word:") and o["at"][5:].strip(PUNCT) not in lt:
                rep.e("overlay", f"{o['kind']} at '{o['at']}' — not a word of this beat", i)
            lim = PROFILES["overlay_limits"][o["kind"]]["text"]
            if len(o.get("text", "")) > lim:
                rep.e("overlay", f"{o['kind']} text over {lim} chars", i)
            if o["kind"] == "label" and o.get("text", "") != o.get("text", "").upper():
                rep.e("overlay", "labels are CAPS", i)
        for at, name in s.get("sfx", []):
            if name not in PROFILES["sfx"]:
                rep.e("sfx", f"unknown sound '{name}'", i)
            if at != "start" and not (at.startswith("word:") and at[5:].strip(PUNCT) in lt):
                rep.e("sfx", f"sfx at '{at}' must be start or word:<word>", i)
    if stage != "story":
        dis = sum(1 for s in sc if s.get("edit_in") == "dissolve")
        if dis < 3:
            rep.w("edit", f"only {dis} dissolves; {R['id']} has {R['transitions']['dissolve']}")
    blob = json.dumps(doc, ensure_ascii=False).lower()
    for w in CF["reference_titles"]:
        if w in blob:
            rep.e("originality", f"reuses reference story/title '{w}'")


def validate_publish(doc, rep, script):
    check_schema(doc, schema("publish"), rep)
    if rep.errors:
        return
    P = PROFILES["publish"]
    if not re.match(P["title_pattern"], doc["title_line"]):
        rep.e("title", "title_line must be a short question/paradox title starting Why/What/How/The")
    if doc["hashtags"][0] != "#animation":
        rep.e("hashtags", "hashtags start with #animation")
    texts = [doc[k] for k in ("title_line", "youtube_title", "caption_primary", "caption_alt", "description", "cta", "pinned_comment")] + doc["keywords"]
    for x in texts:
        if re.search(CF["chars"], x):
            rep.e("contamination", "post text has Devanagari or ₹")
            break
    if "@outrichguy" not in doc["caption_primary"]:
        rep.e("brand", "caption_primary carries 'Follow Cons & Coins and @outrichguy'")
    nw = len(doc["caption_primary"].split("\n\n")[0].split())
    if not P["story_words"][0] <= nw <= P["story_words"][1]:
        rep.e("caption", f"first paragraph {nw} words; {P['story_words']}")
    if script and re.search(r"\byou see\b", doc["caption_primary"], re.IGNORECASE):
        rep.e("caption", "the caption must stop before the reveal")
    blob = " ".join(texts).lower()
    for w in CF["reference_titles"]:
        if w in blob:
            rep.e("originality", f"reuses '{w}'")


def validate_judge(doc, rep):
    check_schema(doc, schema("judge"), rep)
    if rep.errors:
        return
    q = PROFILES["qc"]
    total = sum(doc["scores100"].values())
    if abs(total - doc["total"]) > 0.5:
        rep.e("judge", f"total {doc['total']} ≠ sum {total}")
    want = "ship" if total >= q["ship_at"] else "fix" if total >= q["fix_at"] else "rebuild"
    if (doc["hard_fails"] or doc["mistakes"]) and want == "ship":  # any MISTAKES.md hit blocks shipping
        want = "fix"
    known = set(re.findall(r"^- (M\d{2}) ", (SKILL / "MISTAKES.md").read_text(encoding="utf-8"), re.MULTILINE))
    for m in doc["mistakes"]:
        if m["id"] not in known:
            rep.e("judge", f"unknown mistake id {m['id']} (see MISTAKES.md)")
    if doc["verdict"] != want:
        rep.e("judge", f"verdict should be '{want}'")


def validate_ideas(doc, rep):
    check_schema(doc, schema("ideas"), rep)
    if rep.errors:
        return
    for i, p in enumerate(doc["pitches"]):
        blob = json.dumps(p, ensure_ascii=False).lower()
        if re.search(CF["chars"], blob):
            rep.e("contamination", f"pitch {i} has Devanagari or ₹")
        for w in CF["reference_titles"]:
            if w in blob:
                rep.e("originality", f"pitch {i} reuses '{w}'")
        if any(w in " ".join(p["sources"]).lower() for w in PROFILES["weak_sources"]):
            rep.e("facts", f"pitch {i} cites a weak source")
    pk = doc["pitches"][doc["pick"]]
    if len({re.sub(r"^https?://(www\.)?", "", u).split("/")[0] for u in pk["sources"]}) < 2:
        rep.e("facts", "the picked pitch needs specific pages from 2 independent sources")


def validate_words(doc, rep, script):
    check_schema(doc, schema("words"), rep)
    if rep.errors:
        return
    if len(doc["beats"]) != len(script["scenes"]):
        rep.e("words", "beat count differs from the script")
        return
    for b, s in zip(doc["beats"], script["scenes"]):
        if len(b["words"]) != len(tokens(s["line"])):
            rep.e("words", f"{len(b['words'])} timed words vs {len(tokens(s['line']))}", b["i"] + 1)
    for b1, b2 in zip(doc["beats"], doc["beats"][1:]):
        if b2["start_s"] - b1["end_s"] > PROFILES["audio"]["max_voice_gap_s"] + 0.05:
            rep.e("words", f"{b2['start_s'] - b1['end_s']:.2f} s silence before beat", b2["i"] + 1)


def validate_timeline(doc, rep, script):
    check_schema(doc, schema("timeline"), rep)
    if rep.errors:
        return
    R = ref(doc["reference"])
    C = PROFILES["camera"]
    fps = doc["fps"]
    main = doc["outro"]["start_f"]
    if not 0.85 * R["duration_s"] <= main / fps <= 1.15 * R["duration_s"]:
        rep.e("pace", f"story runs {main / fps:.1f} s; {R['id']} {R['duration_s']} s (±15 %)")
    cuts = [s for s in doc["shots"] if s["transition_in"]["kind"] == "cut"]
    if len(cuts) > max(C["hard_cuts_per_video"][1], R["transitions"]["cut"]):
        rep.e("edit", f"{len(cuts)} hard cuts; {R['id']} uses at most {max(2, R['transitions']['cut'])}")
    for s in doc["shots"]:
        k = s["transition_in"]
        if k["kind"] == "dissolve" and not C["dissolve_frames"][0] <= k["frames"] <= C["dissolve_frames"][1]:
            rep.e("edit", f"{s['id']}: dissolve of {k['frames']} frames (3–6)")
    durs = [(s["end_f"] - s["start_f"]) / fps for s in doc["shots"]]
    asl = sum(durs) / len(durs)
    if not C["asl_s"][0] * 0.8 <= asl <= C["asl_s"][1] * 1.25:
        rep.e("edit", f"average shot {asl:.2f} s; family 3.2–5.0 s")
    if abs(asl - R["shots"]["mean_s"]) > 0.4 * R["shots"]["mean_s"]:
        rep.e("edit", f"average shot {asl:.2f} s; {R['id']} averages {R['shots']['mean_s']} s (±40 %) — add/remove dissolves at place/time changes")
    moving = sum(k2["f"] - k1["f"] for s in doc["shots"] for k1, k2 in zip(s["camera_keys"], s["camera_keys"][1:]) if k1.get("move", "creep") != "hold")
    if moving / main < C["moving_frac_min"] - 0.05:
        rep.e("camera", f"camera moves {moving / main:.0%} of the time; family ≥ {C['moving_frac_min']:.0%}")
    for c in doc["captions"]:
        if len(c["words"]) > 2:
            rep.e("captions", f"caption at frame {c['start_f']} has {len(c['words'])} words (1–2)")
    if doc["music"][0]["f"] != 0:
        rep.e("music", "bed starts at frame 0")


def main(argv):
    if len(argv) < 3 or argv[1] not in ("script", "publish", "judge", "ideas", "words", "timeline"):
        print(__doc__)
        return 2
    args = [a for a in argv[3:] if a != "--json"]
    opts = dict(zip(args[::2], args[1::2]))
    doc = load(argv[2])
    sc = load(opts["--script"]) if "--script" in opts else None
    rep = Report()
    {
        "script": lambda: validate_script(doc, rep, opts.get("--stage", "dressed")),
        "publish": lambda: validate_publish(doc, rep, sc),
        "judge": lambda: validate_judge(doc, rep),
        "ideas": lambda: validate_ideas(doc, rep),
        "words": lambda: validate_words(doc, rep, sc),
        "timeline": lambda: validate_timeline(doc, rep, sc),
    }[argv[1]]()
    if "--json" in argv:
        print(json.dumps({"errors": rep.errors, "warnings": rep.warnings}, ensure_ascii=False, indent=1))
    else:
        print("\n".join(rep.errors + rep.warnings))
        print(f"{'FAIL' if rep.errors else 'OK'}: {len(rep.errors)} errors, {len(rep.warnings)} warnings")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
