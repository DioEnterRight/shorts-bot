#!/usr/bin/env python3
"""Regression tests for cons-coins-hindi. Standard library (+ kokoro_onnx tokenizer if installed, + PIL for the cast
smoke test). Run: python3 tools/test_skill.py   (or pytest on this file). Each test names the issue it guards."""

import copy
import json
import re
import sys
from pathlib import Path

TOOLS = Path(__file__).resolve().parent
sys.path.insert(0, str(TOOLS))
import packet
import timeline as TL
import validate as V
from common import PROFILES, SKILL, Report, load
from translit import align
from tts_text import tts_text

EX = SKILL / "schemas" / "examples"
REFS = list(PROFILES["references"])


def ex(n):
    return load(EX / n)


def run(kind, doc, *a, **k):
    rep = Report()
    getattr(V, f"validate_{kind}")(doc, rep, *a, **k)
    return rep


def mut(doc, fn):
    d = copy.deepcopy(doc)
    fn(d)
    return d


R1, R5 = ex("script_R1.json"), ex("script_R5.json")


# ---------------- gold examples
def test_gold_examples_pass():
    for rid, s in (("R1", R1), ("R5", R5)):
        assert not run("script", s).errors, (rid, run("script", s).errors)
        story = mut(s, lambda d: [b.update(overlays=[], sfx=[], acting=[]) for b in d["scenes"]])
        assert not run("script", story, "story").errors
        assert not run("publish", ex(f"publish_{rid}.json"), s).errors
        assert not run("judge", ex(f"judge_{rid}.json")).errors
        assert not V.Report().errors
    assert not run("ideas", ex("ideas_R1.json")).errors


# ---------------- 1. Roman lock
def test_no_devanagari_screen_mode_exists():
    for p in (
        [x for x in (SKILL / "tools").glob("*.py") if x.name != "test_skill.py"]
        + list((SKILL / "prompts").glob("*.md"))
        + [SKILL / "profiles" / "profiles.json"]
    ):
        t = p.read_text(encoding="utf-8")
        assert "--screen-script" not in t or p.name == "validate.py", p
        assert '"devanagari"' not in t and "screen_script\": \"devanagari" not in t, p
    assert PROFILES["channel"]["screen_script"] == "roman_hinglish"
    assert V.main(["v", "script", str(EX / "script_R1.json"), "--screen-script", "devanagari"]) == 2


def test_devanagari_on_screen_is_rejected():
    assert "roman" in run("script", mut(R1, lambda d: d["scenes"][2].update(caption="शहर के हर मंदिर"))).codes()
    assert "roman" in run("script", mut(R1, lambda d: d["scenes"][1]["overlays"][1].update(head="कमाई"))).codes()
    assert "roman" in run("script", mut(R1, lambda d: d.update(title="अगरबत्ती वाली"))).codes()
    assert "roman" in run("publish", mut(ex("publish_R1.json"), lambda d: d.update(caption_alt="मीना की कहानी देखो पूरी कहानी")), R1).codes()


# ---------------- 2. voice line: English words must be said, not spelled
def test_latin_in_voice_line_is_rejected():
    rep = run("script", mut(R1, lambda d: d["scenes"][11].update(line="फिर grinder में पीसकर, कोयले के powder और गोंद के साथ masala बनाया,")))
    assert "tts" in rep.codes(), rep.errors[:3]
    assert (
        "tts"
        in run(
            "script",
            mut(R1, lambda d: d["scenes"][1].update(line="सिर्फ 30 दिन में CEO ने ₹30,000 कमा लिए!", caption="sirf 30 din mein CEO ne ₹30,000 kama liye!")),
        ).codes()
    )


def test_tts_text_rules():
    assert tts_text("कुल बिक्री हुई ₹2,10,000!") == "कुल बिक्री हुई 2,10,000 रुपये!"
    assert tts_text("₹5 लाख का कर्ज") == "5 लाख रुपये का कर्ज"
    for bad in ("उसने machine लगाई", "₹2.46 लाख", "कीमत $5"):
        try:
            tts_text(bad)
            raise AssertionError(bad)
        except ValueError:
            pass


def test_kokoro_never_gets_english_phonemes():
    try:
        from kokoro_onnx.tokenizer import Tokenizer
    except ImportError:
        print("  (kokoro_onnx not installed: phoneme check skipped)")
        return
    t = Tokenizer()
    for s in R1["scenes"] + R5["scenes"]:
        ph = t.phonemize(tts_text(s["line"]), "hi")
        assert "(en)" not in ph, (s["line"], ph)
    assert "(en)" in t.phonemize("उसने machine लगाई", "hi")  # proves the check would catch the bug


# ---------------- 3. caption = same words, same order
def test_caption_alignment():
    assert align("उसने एक छोटी श्रेडर मशीन लगाई", "usne ek chhoti shredder machine lagaayi") == []
    assert align("इस लड़के ने सड़क किनारे फेंके", "is ladke ne kinare sadak phenke")
    assert align("मीना ने कुछ नहीं कहा", "Meena ne sab kuch kaha")
    assert align("सिर्फ 30 दिन में ₹30,000", "sirf 30 din mein ₹35,000")
    assert align("सिर्फ 30 दिन में", "sirf 30 din mein kama liye")
    rep = run("script", mut(R1, lambda d: d["scenes"][9].update(caption="khel doosre hafte badal gaya.")))
    assert "caption" in rep.codes()


# ---------------- 4. money
def test_ledger_catches_omitted_sale():
    d = mut(R5, lambda d: d["ledger"].update(items=[i for i in d["ledger"]["items"] if i["id"] != "sale_wet"]))
    c = run("script", d).codes()
    assert "ledger" in c


def test_ledger_rejects_buyer_resale_profit_gende_fault():
    def gende(d):
        d["ledger"]["items"].append(
            {
                "id": "cold",
                "kind": "revenue",
                "label": "diwali sale",
                "qty": 1300,
                "unit": "kilo",
                "unit_price": 120,
                "amount": 156000,
                "seller": "cold_storage",
                "buyer": "market",
            }
        )
        d["ledger"]["net"] += 156000

    assert any("buyer's resale" in e for e in run("script", mut(R5, gende)).errors)


def test_ledger_math_and_unledgered_numbers():
    assert "ledger" in run("script", mut(R1, lambda d: d["ledger"]["items"][0].update(amount=47000))).codes()
    assert "ledger" in run("script", mut(R1, lambda d: d["ledger"].update(net=31000))).codes()
    assert (
        "ledger"
        in run(
            "script",
            mut(
                R1,
                lambda d: d["scenes"][2].update(
                    line="शहर के हर मंदिर के बाहर रोज़ ₹700 के फूल फेंके जाते थे।", caption="shehar ke har mandir ke bahar roz ₹700 ke phool phenke jaate the."
                ),
            ),
        ).codes()
    )
    assert "ledger" in run("script", mut(R5, lambda d: d["ledger"]["stock"][0].update(total=4500))).codes()


def test_hook_states_net_for_result_first():
    d = mut(
        R1,
        lambda d: d["scenes"][1].update(
            line="सिर्फ 30 दिन में अच्छे पैसे कमा लिए!",
            caption="sirf 30 din mein achhe paise kama liye!",
            overlays=[d["scenes"][1]["overlays"][0]],
            sfx=[],
            acting=[],
            emphasis="paise",
        ),
    )
    assert "hook" in run("script", d).codes()


# ---------------- 5. pacing = the reference's, never shortened
def test_r5_cannot_be_shortened_to_70s():
    short = mut(R5, lambda d: d.update(scenes=d["scenes"][:12] + d["scenes"][-6:]))
    assert "length" in run("script", short, "story").codes()


def test_timeline_matches_reference_rhythm():
    for s in (R1, R5):
        tl = TL.build(s, TL.estimate_words(s))
        rep = run("timeline", tl, s)
        assert not rep.errors, rep.errors
        bad = copy.deepcopy(tl)
        bad["shots"][3]["transition_in"] = {"kind": "dissolve", "frames": 12}
        assert "shots" in run("timeline", bad, s).codes()
        bad = copy.deepcopy(tl)
        bad["music"][0]["f"] = 30
        assert "music" in run("timeline", bad, s).codes()
        bad = copy.deepcopy(tl)
        bad["captions"][0]["words"][0]["w"] = "मीना"
        assert "roman" in run("timeline", bad, s).codes()


def test_words_gap_limit():
    w = TL.estimate_words(R1)
    assert not run("words", w, R1).errors
    w2 = copy.deepcopy(w)
    for b in w2["beats"][5:]:
        b["start_s"] += 0.6
        b["end_s"] += 0.6
        for x in b["words"]:
            x["s"] += 0.6
            x["e"] += 0.6
    assert "words" in run("words", w2, R1).codes()


# ---------------- 6. ideas schema = prompt (exactly 6)
def test_ideas_exactly_six():
    i = ex("ideas_R1.json")
    assert "schema" in run("ideas", mut(i, lambda d: d["pitches"].pop())).codes()
    assert "schema" in run("ideas", mut(i, lambda d: d["pitches"].append(d["pitches"][0]))).codes()
    assert (
        "6" in (SKILL / "prompts" / "ideas.md").read_text()
        and json.loads((SKILL / "schemas" / "ideas.schema.json").read_text())["properties"]["pitches"]["minItems"] == 6
    )


# ---------------- 7. originality / contamination
def test_contamination_and_originality():
    assert "contamination" in run("script", mut(R1, lambda d: d["scenes"][6].update(visual="a man in a boater hat laughs at the stall"))).codes()
    assert "originality" in run("script", mut(R1, lambda d: d["hero"].update(name="Vikas"))).codes()
    assert "originality" in run("script", mut(R1, lambda d: d["scenes"][7].update(line="ये लोहा रखकर क्या अचार डालेगा?"))).codes()
    assert "overlay" in run("script", mut(R1, lambda d: d["scenes"][3]["overlays"].append({"kind": "headline", "at": "start", "text": "₹500"}))).codes()
    assert (
        "overlay" in run("script", mut(R5, lambda d: d["scenes"][2]["overlays"].append({"kind": "card", "at": "start", "head": "x", "value": "₹30"}))).codes()
    )


# ---------------- 8. packets build, keep every essential, fit small models
def test_packets_build_everywhere():
    plan = (EX / "plan_R1.json").read_text(encoding="utf-8")
    for t in packet.TASKS:
        for rid in REFS:
            p = packet.build(t, rid, plan, (1, 6) if t in ("lines", "dress") else None)
            assert "{{" not in p
            assert "Roman" in p, (t, rid)
            for w in ("boater", "top hat", "CLACK"):
                assert w not in p, (t, rid, w)
            if t in ("lines", "repair"):
                assert "Devanagari ONLY" in p or "Devanagari only" in p, t
            if t in ("plan", "lines", "dress"):
                assert packet.tokens_estimate(p) < 9000, (t, rid, packet.tokens_estimate(p))


def test_no_lite_mode():
    assert "--lite" not in (TOOLS / "packet.py").read_text().replace("No 'lite' mode", "")


# ---------------- 9. consistency of the single authority
def test_profiles_schemas_style_consistent():
    sch = json.loads((SKILL / "schemas" / "script.schema.json").read_text())
    it = sch["properties"]["scenes"]["items"]["properties"]
    L = PROFILES["library"]
    assert it["set"]["enum"] == L["sets"] and it["light"]["enum"] == L["light"] and it["slot"]["enum"] == PROFILES["slots"]
    assert sch["properties"]["reference"]["enum"] == REFS
    style = (SKILL / "profiles" / "style.md").read_text(encoding="utf-8")
    for x in L["roles"] + L["sets"]:
        assert f"`{x}`" in style, x
    import cast

    assert (
        sorted(cast.ROLES) == sorted(L["roles"]) and set(cast.POSES) <= set(L["poses"]) and set(cast.EXPRESSIONS) <= set(L["expressions"])
    )  # cast.py = 2D animatic fallback; the 3D rig has the full library
    jm = json.loads((SKILL / "schemas" / "judge.schema.json").read_text())["properties"]["scores100"]["properties"]
    assert {k: v["maximum"] for k, v in jm.items()} == PROFILES["qc"]["weights"]
    for rid in REFS:
        assert (SKILL / "blueprints" / f"{rid}.json").exists()
        seg = {"R1": "nariyal", "R2": "rakh", "R3": "shuttering", "R5": "gende"}[rid]
        s = json.loads((SKILL / "evidence" / f"{seg}.segments.json").read_text())
        assert len(s["shots"]) == PROFILES["references"][rid]["shots"]["n"] or rid == "R3"


def test_cast_sprites_draw():
    import cast

    for r in cast.ROLES:
        im = cast.sprite(r, "wave", "shout", 120)
        assert im.getbbox() is not None


def test_doc_paths_exist():
    miss = []
    for md in list(SKILL.glob("*.md")) + list((SKILL / "profiles").glob("*.md")):
        for r in re.findall(r"`((?:tools|schemas|profiles|prompts|blueprints|evidence)/[\w./-]+)`", md.read_text(encoding="utf-8")):
            if not (SKILL / r).exists() and "<" not in r and "*" not in r:
                miss.append(f"{md.name}: {r}")
    assert not miss, miss


def test_autofix_repairs_free_model_mistakes():
    """typical free-model slips (fenced JSON, trailing comma, 'Push', 'Medium shot', bad emphasis, extra actor, unknown
    sound, misspelt word refs, diacritics) are fixed by code, so the validator passes with no model repair round"""
    import copy
    import json as _j
    import subprocess
    import sys as _s
    import tempfile

    gold = R1
    bad = copy.deepcopy(gold)
    sc = bad.get("scenes") or bad.get("beats")
    s0 = sc[0]
    s0["emphasis"] = "zzzz"
    if "move" in s0:
        s0["move"] = "Push In"
    if "shot" in s0:
        s0["shot"] = "Medium shot"
    for c in s0.get("camera", []):
        c["move"] = c.get("move", "push").title()
    s0.setdefault("acting", []).append(
        {"who": "nobody_here", "at": "start", "pose": sc[0].get("acting", [{}])[0].get("pose", "idle") if s0.get("acting") else "idle", "expression": "worried"}
    )
    s0.setdefault("sfx", []).append(["start", "cash_registerr"])
    for s in sc:
        for a in s.get("acting", []):
            if str(a.get("at", "")).startswith("word:"):
                a["at"] = a["at"] + "x"
        if "caption" in s:
            s["caption"] = s["caption"].replace("a", "ā", 1)
    raw = "Sure! Here is the JSON:\n```json\n" + _j.dumps(bad, ensure_ascii=False, indent=1).replace("\n  ]\n}", ",\n  ]\n}") + "\n```\nHope it helps"
    d = tempfile.mkdtemp()
    p = Path(d) / "reply.txt"
    p.write_text(raw, encoding="utf-8")
    r = subprocess.run(
        [_s.executable, str(SKILL / "tools" / "autofix.py"), "script", str(p), "--out", str(Path(d) / "fixed.json")],
        capture_output=True,
        text=True,
        check=False,
    )
    assert r.returncode == 0, r.stderr
    assert r.stdout.count("FIX") >= 5, r.stdout
    v = subprocess.run(
        [_s.executable, str(SKILL / "tools" / "validate.py"), "script", str(Path(d) / "fixed.json")], capture_output=True, text=True, check=False
    )
    assert v.returncode == 0, v.stdout[-1500:]


# ---- spec phases 5, 7, 8, 9 (screen composition, names, outro, ducking)
def test_popups_stay_in_safe_zone_and_off_faces():
    """7.2/7.3: a pop-up drawn at the top edge over a face moves inside x 0.10-0.90, y 0.15-0.66 and off the face"""
    import face_avoid as FA
    from PIL import Image, ImageDraw

    W, H = 360, 640
    FA._FACES, FA._CHOICE = [[[0.30, 0.10, 0.70, 0.40, "hero"]]] * 40, {}
    lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(lay).rectangle((40, 5, 320, 90), fill=(255, 255, 255, 255))
    bb = FA.shift(lay, {"id": "t1", "enter_f": 0, "exit_f": 30, "enter_scale": [0.6, 1.08, 1.0]}, W, H).getbbox()
    assert bb[0] >= 0.10 * W - 1 and bb[2] <= 0.90 * W + 1 and bb[1] >= 0.15 * H - 1 and bb[3] <= 0.66 * H + 1, bb
    assert FA._overlap((bb[0] / W, bb[1] / H, bb[2] / W, bb[3] / H), FA._FACES[0], 0) < 0.01, bb
    FA._FACES = None


def test_bubble_follows_its_speaker():
    """7.1: the bubble is re-anchored every frame to the speaker's head (moves when the head moves)"""
    import face_avoid as FA

    FA._FACES, FA._BUB = [[[0.15, 0.45, 0.35, 0.60, "a"], [0.65, 0.45, 0.85, 0.60, "b"]], [[0.55, 0.45, 0.75, 0.60, "a"]]], {}
    o = {"id": "b1", "speaker": "a"}
    x1 = FA.bubble_at(o, 0, 120, 60, 360, 640)[0]
    FA._BUB = {}
    x2 = FA.bubble_at(o, 1, 120, 60, 360, 640)[0]
    assert x2 - x1 > 0.25 * 360, (x1, x2)
    assert FA.bubble_at({"id": "b2", "speaker": "nobody"}, 0, 120, 60, 360, 640) is None
    FA._FACES = None


def test_outro_has_story_hook_and_fits():
    """9.2/9.4: the end card carries the script's own question, both handles, the exact B2B line, and is long enough"""
    import outro

    tl = TL.build(R1, TL.estimate_words(R1)) if hasattr(TL, "estimate_words") else None
    o = tl["outro"]
    assert o["hook"] == R1["comment_hook"] and o["end_f"] - o["start_f"] >= 90
    assert outro.check_timing(o["end_f"] - o["start_f"]) is None
    assert "outrichguy.com" in outro.B2B_LINE and outro.HANDLES == ("@consandcoins", "@outrichguy")


def test_hero_must_be_named():
    """5.1: a script whose hero has no name fails"""
    d = _hindi_noname()
    assert any("names" in e for e in run("script", d).errors)


def test_music_ducks_under_dialogue():
    """8.2: the mixer's music sits 20-25 dB under a steady voice (measured like validate_audio on the signals)"""
    import mix as M
    import numpy as np

    t = np.arange(int(4 * M.SR)) / M.SR
    v = 0.2 * np.sin(2 * np.pi * 180 * t) * (t < 3)
    on = M.voice_activity(v)
    assert on[: int(2.5 * M.SR)].mean() > 0.95 and not on[int(3.5 * M.SR) :].any()
    g = M.smooth_gain(np.where(on, -22.0, -12.0))
    assert abs(g[int(2 * M.SR)] + 22) < 0.5 and g[-1] > -14.0  # ducked while speaking, recovering smoothly after


def _hindi_noname():
    import copy as _c

    d = _c.deepcopy(R1)
    for c in d["cast"]:
        if c["role"] == "hero":
            c.pop("name", None)
    return d


def test_judge_mistake_blocks_ship():
    """MISTAKES.md: one checklist hit means the judge cannot say ship; ids must exist"""
    import copy as _c

    d = _c.deepcopy(load(EX / "judge_R1.json"))
    d["mistakes"] = [{"id": "M23", "beat": 3, "second": 9.5, "issue": "label on the banker's face", "fix": "move the label up"}]
    d["verdict"] = "ship"
    errs = run("judge", d).errors
    assert any("verdict" in e for e in errs) or d["total"] < 0, errs
    d["mistakes"][0]["id"] = "M99"
    assert any("M99" in e for e in run("judge", d).errors)


def test_popups_never_overlap_each_other():
    """M53: two pop-ups on screen together are placed apart"""
    import face_avoid as FA
    from PIL import Image, ImageDraw

    W, H = 360, 640
    FA._FACES, FA._CHOICE, FA._PLACED = [[]] * 60, {}, []
    boxes = []
    for i in range(2):
        lay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        ImageDraw.Draw(lay).rectangle((80, 160, 280, 240), fill=(255, 255, 255, 255))
        boxes.append(FA.shift(lay, {"id": f"p{i}", "enter_f": 0, "exit_f": 50}, W, H).getbbox())
    a, b = boxes
    assert a[2] <= b[0] or b[2] <= a[0] or a[3] <= b[1] or b[3] <= a[1], boxes
    FA._FACES = None


if __name__ == "__main__":
    fails = 0
    tests = [(n, f) for n, f in list(globals().items()) if n.startswith("test_")]
    for n, f in tests:
        try:
            f()
            print("PASS", n)
        except AssertionError as e:
            fails += 1
            print("FAIL", n, str(e)[:300])
    print(f"{len(tests) - fails}/{len(tests)} passed")
    sys.exit(1 if fails else 0)
