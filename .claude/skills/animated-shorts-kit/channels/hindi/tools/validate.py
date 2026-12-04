#!/usr/bin/env python3
"""Validate a Hindi-skill artifact. Prints 'E <code> [beat N]: msg' / 'W ...' lines; exit 1 on any error.

  python3 tools/validate.py script   script.json [--stage story] [--json]
  python3 tools/validate.py publish  publish.json --script script.json [--json]
  python3 tools/validate.py judge    judge.json [--json]
  python3 tools/validate.py ideas    ideas.json [--json]
  python3 tools/validate.py words    words.json --script script.json [--json]
  python3 tools/validate.py timeline timeline.json --script script.json [--json]
--stage story = right after the script step (overlays, sfx, acting not added yet).
There is NO screen-script option: screen text is Roman Hinglish, always.
"""

import json
import re
import sys

from common import SKILL, DEV, PROFILES, PUNCT, Report, check_schema, load, ref, rupees, schema, tokens
from translit import align
from tts_text import problems as tts_problems

ROMAN_OK = re.compile(r"^[A-Za-z0-9₹ ,.!?'\"\-:/×+=%@&#()…·|—–;\n🌸🧅🥥🌼🏗️♻️☕🔥💰🪔🌑🧺🍅🥭🌾🪙‍️]*$")
CF = PROFILES["contamination_forbidden"]


def has(text, phrase):
    if re.fullmatch(r"[A-Za-z ]+", phrase):
        return re.search(r"\b" + re.escape(phrase) + r"\b", text, re.I) is not None
    return phrase in text


def roman_only(text):
    return not DEV.search(text or "")


# ---------------------------------------------------------------- ledger
def check_ledger(doc, rep):
    L = doc["ledger"]
    tot = {"revenue": 0, "cost": 0, "loan_repayment": 0}
    amounts, prices = set(), set()
    for it in L["items"]:
        k = it["kind"]
        tot[k] += it["amount"]
        amounts.add(int(it["amount"]))
        if k == "revenue":
            if it.get("seller") != "hero":
                rep.e("ledger", f"revenue '{it['id']}' is not the hero's sale (seller={it.get('seller')!r}); a buyer's resale profit is never the hero's money")
            for f in ("qty", "unit", "unit_price", "buyer"):
                if f not in it:
                    rep.e("ledger", f"revenue '{it['id']}' needs {f}")
            if "qty" in it and "unit_price" in it:
                prices.add(int(it["unit_price"]))
                if abs(it["qty"] * it["unit_price"] - it["amount"]) > 0.5:
                    rep.e("ledger", f"revenue '{it['id']}': {it['qty']} × {it['unit_price']} = {it['qty'] * it['unit_price']:g}, not {it['amount']}")
    net = tot["revenue"] - tot["cost"] - tot["loan_repayment"]
    if abs(net - L["net"]) > 0.5:
        rep.e("ledger", f"net should be {net:g} (revenue {tot['revenue']:g} − cost {tot['cost']:g} − loan {tot['loan_repayment']:g}), not {L['net']}")
    if L.get("loan") and abs(L["loan"] - tot["loan_repayment"]) > 0.5:
        rep.w("ledger", f"loan {L['loan']} but repayments total {tot['loan_repayment']}")
    for st in L.get("stock", []):
        sold = sum(it.get("qty", 0) for it in L["items"] if it["kind"] == "revenue" and it.get("unit") == st["unit"])
        if abs(sold + st["lost"] - st["total"]) > 0.5:
            rep.e("ledger", f"stock {st['total']} {st['unit']} but sold {sold:g} + lost {st['lost']} — every unit must be accounted for")
    allowed = amounts | prices | {int(L["net"])} | {int(c["amount"]) for c in L["context"]}
    if L.get("loan"):
        allowed.add(int(L["loan"]))
    for i, s in enumerate(doc["scenes"], 1):
        for txt in (s["line"], s["caption"]):
            for v in rupees(txt):
                if v not in allowed:
                    rep.e("ledger", f"₹{v:,} is spoken/shown but is not a ledger amount, unit price, net or context number", i)
    return L["net"]


# ---------------------------------------------------------------- script
def check_names(doc, rep):
    """spec 5.1: important characters have names, are introduced as 'Name the Role' when they first appear, and important
    narrated actions say WHO acts (not a bare pronoun at the start of a line)"""
    named = {c["role"]: c for c in doc.get("cast", [])}
    hero = named.get("hero")
    if hero is not None and not hero.get("name"):
        rep.e("names", "the hero needs a name (cast[].name) - use the story's real name when it has one")
    told = set()
    for i, s in enumerate(doc["scenes"], 1):
        text = s.get("caption") or s.get("line", "")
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
            re.search(r"^(usne|unhone|woh|wo|isne|is ladki|is ladke|is aadmi|ye|yeh)\b", low)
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
    if doc["family"] != R["family"]:
        rep.e("profile", f"reference {R['id']} belongs to family {R['family']}, script says {doc['family']}")
    sc = doc["scenes"]
    wps = R["words_per_second"]
    words = [len(tokens(s["line"])) for s in sc]
    est = sum(words) / wps + sum(s.get("pause_after_s", 0) for s in sc)
    lo, hi = 0.85 * R["duration_s"], 1.15 * R["duration_s"]
    if not lo <= est <= hi:
        rep.e(
            "length",
            f"~{est:.0f} s of narration at {wps} words/s; {R['id']} runs {R['duration_s']} s (allowed {lo:.0f}–{hi:.0f}). Keep the reference's pacing: add or cut whole beats, not speed",
        )
    bw = R["beat_words"]
    for i, w in enumerate(words, 1):
        if not bw["min"] <= w <= bw["max"]:
            rep.e("beat_words", f"{w} words; allowed {bw['min']}–{bw['max']}", i)
    # slots
    slots = [s["slot"] for s in sc]
    if slots[0] != "hook":
        rep.e("slot", "the first beat must be the hook", 1)
    for s in R["required_slots"]:
        if s not in slots:
            rep.e("slot", f"missing required slot '{s}' for {R['id']}")
    for s, k in R["min_slot_count"].items():
        if slots.count(s) < k:
            rep.e("slot", f"slot '{s}' needs ≥ {k} beats")
    first = [slots.index(s) for s in R["slot_order"] if s in slots]
    if first != sorted(first):
        rep.e("slot_order", f"first appearances must follow {R['slot_order']}")
    hook_words = 0
    for s in sc:
        if s["slot"] != "hook":
            break
        hook_words += len(tokens(s["line"]))
    if hook_words / wps > R["hook_s"] + 1.5:
        rep.e("hook", f"hook ~{hook_words / wps:.1f} s; {R['id']} hook is {R['hook_s']} s (max +1.5 s)")
    net = check_ledger(doc, rep)
    if R["hook_states_net"]:
        hook_txt = " ".join(s["line"] for s in sc if s["slot"] == "hook")
        if net not in rupees(hook_txt):
            rep.e("hook", f"{R['id']} is result-first: the hook must say the net ₹{net:,}")
    for s in [s for s in sc if s["slot"] == "net"]:
        if net not in rupees(s["line"]):
            rep.e("ledger", f"the net beat must say ₹{net:,}", sc.index(s) + 1)
    # cast
    roles = {c["role"] for c in doc["cast"]}
    if "hero" not in roles:
        rep.e("cast", "cast needs role 'hero'")
    if any(c["role_id"] == doc["hero"]["role_id"] for c in doc["cast"] if c["role"] == "hero") is False:
        rep.e("cast", "hero.role_id must match the cast hero")
    ids = [c["role_id"] for c in doc["cast"]]
    if len(ids) != len(set(ids)):
        rep.w("cast", "two roles share one design — viewers cannot tell them apart")
    # beats
    allowed = set(R["overlay_kinds"])
    lim = PROFILES["overlay_limits"]
    sfx_ok = set(PROFILES["sfx"])
    t, last_ov, prev, run = 0.0, 0.0, None, 1
    for i, s in enumerate(sc, 1):
        for p in tts_problems(s["line"]):
            rep.e("tts", p, i)
        if not roman_only(s["caption"]) or not ROMAN_OK.match(s["caption"]):
            rep.e("roman", "caption must be Roman Hinglish only (no Devanagari, no diacritics)", i)
        else:
            for p in align(s["line"], s["caption"]):
                rep.e("caption", f"caption does not match the voice word for word: {p}", i)
        cap = set(tokens(s["caption"]))
        if s["emphasis"].strip(PUNCT) not in cap:
            rep.e("emphasis", f"emphasis '{s['emphasis']}' is not a caption word", i)
        for p in s["people"]:
            if p not in roles:
                rep.e("people", f"'{p}' is not a cast role", i)
        for w in CF["cast_words"]:
            if has(s["visual"].lower(), w):
                rep.e("contamination", f"visual mentions '{w}' (Western-period look) — Hindi videos use the Indian cast/world", i)
        for w in CF["banned_line_phrases"]:
            if w in s["line"]:
                rep.e("banned", f"line uses '{w}'", i)
        if "फ़ॉलो" in s["line"] or "फॉलो" in s["line"] or has(s["caption"], "follow"):
            rep.e("outro", "do not write the follow/outro line — the pipeline adds it", i)
        if stage != "story":
            _per = {}
            for a in s.get("acting", []):
                _per[a["who"]] = _per.get(a["who"], 0) + (0 if a.get("at") == "start" else 1)
            for _w, _n in _per.items():
                if _n > 1:
                    rep.e("acting", f"{_w} changes pose {_n} times; max 1 change per person per beat (a start pose + one change on the action word)", i)
            for a in s.get("acting", []):
                if a["who"] not in s["people"]:
                    rep.e("acting", f"'{a['who']}' acts but is not in this shot's people", i)
                if a["at"].startswith("word:") and a["at"][5:].strip(PUNCT) not in cap:
                    rep.e("acting", f"acting at '{a['at']}' — not a caption word of this beat", i)
            n_main = 0
            for o in s.get("overlays", []):
                k = o["kind"]
                if k not in allowed:
                    rep.e("overlay", f"'{k}' is not used by {R['id']} ({R['family']}); allowed {sorted(allowed)}", i)
                    continue
                if k != "disclaimer":
                    n_main += 1
                if o["at"].startswith("word:") and o["at"][5:].strip(PUNCT) not in cap:
                    rep.e("overlay", f"{k} at '{o['at']}' — not a caption word of this beat", i)
                for f, mx in lim.get(k, {}).items():
                    if f == "rows_max":
                        if len(o.get("rows", [])) > mx:
                            rep.e("overlay", f"ledger has {len(o['rows'])} rows, max {mx}", i)
                        continue
                    vals = [r[0] for r in o.get("rows", [])] if f == "row_label" else [o.get(f, "")]
                    for v in vals:
                        if len(v) > mx:
                            rep.e("overlay", f"{k}.{f} '{v}' is {len(v)} chars, max {mx}", i)
                texts = [o.get(x, "") for x in ("head", "value", "text", "label", "title", "pre", "sub", "count_from")] + [
                    c for r in o.get("rows", []) for c in r[:2]
                ]
                for txt in texts:
                    if txt and (not roman_only(txt)):
                        rep.e("roman", f"overlay text '{txt}' must be Roman Hinglish", i)
                for r in o.get("rows", []):
                    if len(r) == 3 and r[2].startswith("word:") and r[2][5:].strip(PUNCT) not in cap:
                        rep.e("overlay", f"ledger row writes at '{r[2]}' — not a caption word of this beat", i)
                if k in ("card", "calendar", "headline"):
                    shown = {
                        int(x.replace(",", "")) for x in re.findall(r"\d[\d,]*", o.get("value", "") + " " + o.get("text", "")) if len(x.replace(",", "")) > 1
                    }
                    spoken = {int(x.replace(",", "")) for x in re.findall(r"\d[\d,]*", s["caption"])}
                    if shown - spoken:
                        rep.e("overlay", f"{k} shows {sorted(shown - spoken)} but this beat never says it", i)
                if k == "ledger" and s["slot"] == "net":
                    if not o.get("rows") or net not in [int(re.sub(r"[^\d]", "", o["rows"][-1][1]) or 0)]:
                        rep.e("overlay", f"net ledger's last row must be ₹{net:,}", i)
                if k == "bubble":
                    bt = [x.lower() for x in tokens(o.get("text", ""))]
                    if bt and sum(x in {c.lower() for c in cap} for x in bt) / len(bt) < 0.8:
                        rep.e("overlay", "bubble must repeat the spoken words", i)
            if n_main > R["max_overlays_on_screen"] + 1:
                rep.e("overlay", f"{n_main} overlays in one beat; {R['id']} shows max {R['max_overlays_on_screen']} at once", i)
            if n_main:
                last_ov = t + words[i - 1] / wps
            elif t - last_ov > 8:
                rep.w("overlay", f"~{t - last_ov:.0f} s without a new overlay", i)
            for at, name in s.get("sfx", []):
                if name not in sfx_ok:
                    rep.e("sfx", f"unknown sound '{name}'", i)
                if at != "start" and not (at.startswith("word:") and at[5:].strip(PUNCT) in cap):
                    rep.e("sfx", f"sfx time '{at}' must be start or word:<caption word>", i)
        if s["light"] not in R["light"] + ["interior"]:
            rep.e("light", f"light '{s['light']}' is not in {R['id']}'s palette {R['light']}", i)
        if (
            prev
            and prev["set"] == s["set"]
            and prev["light"] != s["light"]
            and s["slot"] not in ("turn", "mistake", "crisis", "karma", "moral", "net", "revenue")
        ):
            rep.w("continuity", f"light jumps {prev['light']}→{s['light']} inside one place", i)
        if prev and prev["set"] == s["set"] and prev.get("shot") == s.get("shot"):
            run += 1
            if run >= 3:
                rep.w("variety", f"{run} beats in a row: {s['set']} {s.get('shot')}", i)
        else:
            run = 1
        prev = s
        t += words[i - 1] / wps
    if stage != "story" and R.get("disclaimer"):
        if "disclaimer" not in [o["kind"] for o in sc[0].get("overlays", [])]:
            rep.e("disclaimer", "beat 1 needs the disclaimer overlay (until video_end)", 1)
    for f in ("title", "description"):
        if not roman_only(doc[f]):
            rep.e("roman", f"{f} must be Roman Hinglish")
    blob = json.dumps(doc, ensure_ascii=False).lower()
    for w in CF["reference_names"]:
        if has(blob, w):
            rep.e("originality", f"uses the reference creator's name/title '{w}'")
    for w in CF["reference_phrases"]:
        if w.lower() in blob:
            rep.e("originality", f"copies a reference line '{w}'")


# ---------------------------------------------------------------- publish
def validate_publish(doc, rep, script):
    check_schema(doc, schema("publish"), rep)
    if rep.errors:
        return
    P = PROFILES["publish"]
    if not re.match(P["title_pattern"], doc["title_line"]):
        rep.e("title", f"title_line {doc['title_line']!r} must look like 'Thing Wala 🧅'")
    if doc["hashtags"][:4] != P["base_hashtags"]:
        rep.e("hashtags", f"hashtags must start with {P['base_hashtags']}")
    texts = [doc[k] for k in ("title_line", "youtube_title", "caption_primary", "caption_alt", "description", "cta", "pinned_comment")] + doc["keywords"]
    if any(DEV.search(x) for x in texts):
        rep.e("roman", "post text must be Roman Hinglish only")
    for m in P["must_contain"]:
        if m.lower() not in doc["caption_primary"].lower():
            rep.e("caption", f"caption_primary must contain '{m}'")
    nw = len(doc["caption_primary"].split("\n\n")[0].split())
    if not P["story_words"][0] <= nw <= P["story_words"][1]:
        rep.e("caption", f"story paragraph {nw} words; allowed {P['story_words']}")
    if "@outrichguy" not in doc["caption_primary"]:
        rep.e("brand", "caption_primary must carry the follow line with @outrichguy")
    if script:
        net = script["ledger"]["net"]
        if net not in rupees(doc["caption_primary"]):
            rep.e("ledger", f"caption_primary must state the net ₹{net:,}")
        allowed = (
            {int(i["amount"]) for i in script["ledger"]["items"]}
            | {int(i.get("unit_price", 0)) for i in script["ledger"]["items"]}
            | {int(c["amount"]) for c in script["ledger"]["context"]}
            | {int(net), int(script["ledger"].get("loan", 0))}
        )
        for x in texts:
            for v in rupees(x):
                if v not in allowed:
                    rep.e("ledger", f"post text says ₹{v:,}, which is not in the script's ledger")
    blob = " ".join(texts).lower()
    for w in CF["reference_names"]:
        if has(blob, w):
            rep.e("originality", f"uses reference name/title '{w}'")


# ---------------------------------------------------------------- judge / ideas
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
    known = set(re.findall(r"^- (M\d{2}) ", (SKILL / "MISTAKES.md").read_text(encoding="utf-8"), re.M))
    for m in doc["mistakes"]:
        if m["id"] not in known:
            rep.e("judge", f"unknown mistake id {m['id']} (see MISTAKES.md)")
    if doc["verdict"] != want:
        rep.e("judge", f"verdict should be '{want}'")
    for k in ("characters", "world", "light", "camera", "logic", "overall"):
        v = doc["scores"].get(k)
        if not isinstance(v, (int, float)) or not 1 <= v <= 10:
            rep.e("judge", f"legacy scores.{k} must be 1–10")


def validate_ideas(doc, rep):
    check_schema(doc, schema("ideas"), rep)
    if rep.errors:
        return
    for i, p in enumerate(doc["pitches"]):
        if not re.match(PROFILES["publish"]["title_pattern"], p["title_line"]):
            rep.e("title", f"pitch {i}: '{p['title_line']}' must look like 'Thing Wala 🧅'")
        blob = json.dumps(p, ensure_ascii=False)
        if DEV.search(blob):
            rep.e("roman", f"pitch {i}: write pitches in Roman Hinglish/English")
        for w in CF["reference_names"]:
            if has(blob.lower(), w):
                rep.e("originality", f"pitch {i}: uses '{w}'")
        nums = [int(x.replace(",", "")) for x in re.findall(r"\d[\d,]*", p["numbers_sketch"])]
        if len(nums) >= 3 and ("×" in p["numbers_sketch"] or " x " in p["numbers_sketch"]):
            if nums[0] * nums[1] != nums[2]:
                rep.e("math", f"pitch {i}: {nums[0]} × {nums[1]} ≠ {nums[2]}")
    best = max(range(6), key=lambda k: doc["pitches"][k]["score"])
    if doc["pitches"][doc["pick"]]["score"] < doc["pitches"][best]["score"]:
        rep.w("ideas", f"pick {doc['pick']} is not the highest score ({best})")


# ---------------------------------------------------------------- words + timeline
def validate_words(doc, rep, script):
    check_schema(doc, schema("words"), rep)
    if rep.errors:
        return
    if len(doc["beats"]) != len(script["scenes"]):
        rep.e("words", f"{len(doc['beats'])} beats of timings for {len(script['scenes'])} script beats")
        return
    prev = 0.0
    for b, s in zip(doc["beats"], script["scenes"]):
        n = len(tokens(s["caption"]))
        if len(b["words"]) != n:
            rep.e("words", f"{len(b['words'])} timed words, caption has {n}", b["i"] + 1)
        for w in b["words"]:
            if w["s"] < prev - 1e-3 or w["e"] < w["s"]:
                rep.e("words", f"word '{w['w']}' time goes backwards", b["i"] + 1)
            prev = w["s"]
    gaps = [b2["start_s"] - b1["end_s"] for b1, b2 in zip(doc["beats"], doc["beats"][1:])]
    for i, g in enumerate(gaps, 2):
        if g > PROFILES["audio"]["max_voice_gap_s"] + 0.05:
            rep.e("words", f"{g:.2f} s of silence before this beat (max {PROFILES['audio']['max_voice_gap_s']})", i)


def validate_timeline(doc, rep, script):
    check_schema(doc, schema("timeline"), rep)
    if rep.errors:
        return
    R = ref(doc["reference"])
    A = PROFILES["animation"]
    fps = doc["fps"]
    main = doc["duration_f"] - (doc["outro"]["end_f"] - doc["outro"]["start_f"])
    if not 0.85 * R["duration_s"] <= main / fps <= 1.15 * R["duration_s"]:
        rep.e("pace", f"story runs {main / fps:.1f} s; {R['id']} runs {R['duration_s']} s (±15 %)")
    shots = doc["shots"]
    prev_end = 0
    for s in shots:
        d = (s["end_f"] - s["start_f"]) / fps
        if s["start_f"] != prev_end:
            rep.e("shots", f"shot {s['id']} starts at frame {s['start_f']}, previous ended at {prev_end} (gap/overlap)")
        prev_end = s["end_f"]
        if d < R["shots"]["min_s"] - 0.05 and s["beat"] != 0:
            rep.e("shots", f"shot {s['id']} lasts {d:.2f} s; {R['id']} min {R['shots']['min_s']} s")
        if d > R["shots"]["max_s"] + 0.05:
            rep.e("shots", f"shot {s['id']} lasts {d:.2f} s; {R['id']} max {R['shots']['max_s']} s")
        if s["transition_in"]["kind"] not in ("cut", "whip", "none"):
            rep.e("shots", f"shot {s['id']}: Hindi references cut (or whip, R5 only), never '{s['transition_in']['kind']}'")
        if s["transition_in"]["kind"] == "whip" and R["transitions"]["whip"] == 0:
            rep.e("shots", f"shot {s['id']}: {R['id']} never whips")
    if prev_end != main:
        rep.e("shots", f"shots end at frame {prev_end}, story ends at {main}")
    durs = sorted((s["end_f"] - s["start_f"]) / fps for s in shots)
    med = durs[len(durs) // 2]
    if abs(med - R["shots"]["median_s"]) > 0.25 * R["shots"]["median_s"]:
        rep.e("shots", f"median shot {med:.2f} s; {R['id']} median {R['shots']['median_s']} s (±25 %)")
    for c in doc["captions"]:
        if (c["end_f"] - c["start_f"]) / fps < A["min_caption_chunk_s"] - 0.02:
            rep.e("captions", f"caption chunk at frame {c['start_f']} shows < {A['min_caption_chunk_s']} s")
        lo, hi = R["caption"]["words_per_chunk"]
        if not 1 <= len(c["words"]) <= hi:
            rep.e("captions", f"caption chunk at frame {c['start_f']} has {len(c['words'])} words (max {hi})")
        if any(DEV.search(w["w"]) for w in c["words"]):
            rep.e("roman", f"caption chunk at frame {c['start_f']} is not Roman")
    for o in doc["overlays"]:
        if o["kind"] != "disclaimer" and (o["exit_f"] - o["enter_f"]) / fps < A["min_overlay_hold_s"] - 0.02:
            rep.w("overlays", f"{o['id']} is on screen only {(o['exit_f'] - o['enter_f']) / fps:.2f} s")
    if doc["music"] and doc["music"][0]["f"] != 0:
        rep.e("music", "the bed must start at frame 0 (it never stops)")


def main(argv):
    if len(argv) < 3 or argv[1] not in ("script", "publish", "judge", "ideas", "words", "timeline"):
        print(__doc__)
        return 2
    kind, path = argv[1], argv[2]
    args = [a for a in argv[3:] if a != "--json"]
    opts = dict(zip(args[::2], args[1::2]))
    if "--screen-script" in opts:
        print("E option: there is no --screen-script; Hindi screen text is always Roman Hinglish")
        return 2
    doc = load(path)
    rep = Report()
    sc = load(opts["--script"]) if "--script" in opts else None
    if kind in ("words", "timeline", "publish") and sc is None and kind != "publish":
        print(f"E usage: {kind} needs --script")
        return 2
    {
        "script": lambda: validate_script(doc, rep, opts.get("--stage", "dressed")),
        "publish": lambda: validate_publish(doc, rep, sc),
        "judge": lambda: validate_judge(doc, rep),
        "ideas": lambda: validate_ideas(doc, rep),
        "words": lambda: validate_words(doc, rep, sc),
        "timeline": lambda: validate_timeline(doc, rep, sc),
    }[kind]()
    if "--json" in argv:
        print(json.dumps({"errors": rep.errors, "warnings": rep.warnings}, ensure_ascii=False, indent=1))
    else:
        print("\n".join(rep.errors + rep.warnings))
        print(f"{'FAIL' if rep.errors else 'OK'}: {len(rep.errors)} errors, {len(rep.warnings)} warnings")
    return 1 if rep.errors else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
