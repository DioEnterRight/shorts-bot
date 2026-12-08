import json

import pytest

from pipeline import brain, languages, voice


@pytest.fixture
def lps(cfg):
    return {c: languages.profile(cfg, c) for c in ("en", "hi")}


@pytest.mark.parametrize("code", ["en", "hi"])
def test_samples_validate(cfg, sample, lps, code):
    s = brain.validate(sample(code), cfg, lps[code])
    assert s["language"] == code and 11 <= len(s["scenes"]) <= 16
    keys = {"line", "visual", "overlay", "emphasis"} | ({"caption"} if code == "hi" else set())
    assert all(set(sc) == keys for sc in s["scenes"])


def test_hindi_emphasis_with_matras_kept(cfg, sample, lps):
    s = brain.validate(sample("hi"), cfg, lps["hi"])
    assert s["scenes"][3]["emphasis"] == "पहिए"
    assert s["scenes"][-1]["emphasis"] == "करोड़पति"


def test_rejects_same_picture_twice(cfg, sample, lps):
    s = sample("en")
    s["scenes"][2]["visual"] = s["scenes"][1]["visual"]
    with pytest.raises(ValueError, match="same visual"):
        brain.validate(s, cfg, lps["en"])


def test_rejects_wrong_language(cfg, sample, lps):
    with pytest.raises(ValueError, match="not in Hindi"):
        brain.validate(sample("en"), cfg, lps["hi"])
    with pytest.raises(ValueError, match="not in English"):
        brain.validate(sample("hi"), cfg, lps["en"])


def test_script_ok_accepts_hinglish():
    assert languages.script_ok("जब आपका stomach खाली होता है तो brain को signal जाता है", "hi")
    assert not languages.script_ok("When your stomach is empty", "hi")


def test_overlays_capped_and_trimmed(cfg, sample, lps):
    s = sample("en")
    for sc in s["scenes"]:
        sc["overlay"] = "one two three four five"
    s = brain.validate(s, cfg, lps["en"])
    labels = [sc["overlay"] for sc in s["scenes"] if sc["overlay"]]
    assert len(labels) == 4 and all(lab == "one two three" for lab in labels)


def test_script_prompt_has_language_rules(cfg, lps):
    idea = {"canonical_en": "Why do we yawn?", "hook": "h"}
    p = brain.build_prompt(cfg, idea, lps["hi"], "explainer", "No data yet.")
    # Hindi rules come from the Hindi channel skill: Devanagari-only voice line, Roman Hinglish on screen
    assert "Roman Hinglish" in p and "Devanagari ONLY" in p and "Why do we yawn?" in p
    p_en = brain.build_prompt(cfg, idea, lps["en"], "explainer", "No data yet.")
    assert "Language: English" in p_en and "Hinglish" not in p_en


def test_playbook_never_overrules_the_mix(cfg, lps, monkeypatch, tmp_path):
    """the model-written playbook once said 'music -10..-15 dB under the voice'; code mixes it 20-25 dB under (M33,
    pipeline/sound.py), so the prompt says code sets levels and review day writes no dB rules"""
    import datetime as dt

    monkeypatch.setattr(brain, "DATA", tmp_path)  # not the live data/playbook.md: once it says "reviewed <that Sunday>" it is no review day
    idea = {"canonical_en": "Why do we yawn?", "hook": "h"}
    p = brain.build_prompt(cfg, idea, lps["en"], "explainer", "No data yet.")
    assert "20-25 dB under the voice" in p
    monkeypatch.setattr(
        brain, "now_ist", lambda: dt.datetime(2026, 12, 6, 10, 0, tzinfo=dt.timezone(dt.timedelta(hours=5, minutes=30)))
    )  # a Sunday: review day
    assert "never sound levels" in brain.build_prompt(cfg, idea, lps["en"], "explainer", "No data yet.")


class FakeTok:
    def phonemize(self, text, lang):
        return "ˌaːpkˌaː (en)stˈʌmək(hi) ɔːɾ (en-us)bɹˈeɪn(hi)"


class FakeKokoro:
    tokenizer = FakeTok()


def test_language_switch_markers_removed():
    out = voice.phonemes_for(FakeKokoro(), "आपका stomach और brain", "hi")
    assert "(" not in out and "stˈʌmək" in out and "bɹˈeɪn" in out


def test_hindi_routes_through_phonemes(lps):
    calls = {}

    class K(FakeKokoro):
        def create(self, text, **kw):
            calls.update(kw, text=text)
            return [0.0], 24000

    voice.speak(K(), "आपका stomach", lps["hi"])
    assert calls["is_phonemes"] is True and calls["voice"] == lps["hi"]["voice"]
    voice.speak(K(), "Your stomach", lps["en"])
    assert calls.get("lang") == "en-us"


def test_hindi_script_needs_roman_hinglish_captions(cfg, sample):
    from pipeline import brain, languages

    lp = languages.profile(cfg, "hi")
    s = sample("hi")
    assert brain.validate(json.loads(json.dumps(s)), cfg, lp)["scenes"][0]["caption"].startswith("is aadmi")
    for bad in ("", "इस aadmi"):
        t = json.loads(json.dumps(s))
        t["scenes"][2]["caption"] = bad
        with pytest.raises(ValueError, match="Roman Hinglish"):
            brain.validate(t, cfg, lp)
    en = sample("en")
    en["scenes"][0]["caption"] = "x"
    assert "caption" not in brain.validate(en, cfg, languages.profile(cfg, "en"))["scenes"][0]


def test_niche_routes_by_language_skill():
    """the repo config has no niche: English reads its channel skill's NICHE.md, Hindi takes niche, rules and voices
    from its channel skill"""
    from pipeline import languages
    from pipeline.common import load_config

    cfg = load_config()
    assert "niche" not in cfg.get("channel", {})
    en, hi = languages.profile(cfg, "en"), languages.profile(cfg, "hi")
    niche_en = languages.niche(cfg, en)
    assert niche_en.startswith("Cons & Coins: scams, heists, money") and niche_en.endswith("(heists, frauds, escapes; nothing graphic)")
    assert niche_en.count("\n- ") == 7 and "<!--" not in niche_en
    assert languages.prompt_text(en) == (languages.ROOT / en["prompt"]).read_text(encoding="utf-8")
    assert "Wala/Wali" in languages.niche(cfg, hi) and "ledger" in languages.niche(cfg, hi)
    assert "Devanagari" in languages.prompt_text(hi) and "Roman Hinglish" in languages.prompt_text(hi)
    assert hi["words_per_second"] == cfg["languages"]["hi"]["words_per_second"] and hi["edge_voice"].startswith("hi-IN")
