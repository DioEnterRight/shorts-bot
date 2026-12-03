"""pipeline/casting.py + library/characters/roles.json: the people a narration names get exactly their cast ids."""
import json

from pipeline import casting, studio


def script(*lines, captions=None):
    return {"scenes": [{"line": l, **({"caption": captions[i]} if captions else {})} for i, l in enumerate(lines)]}


def test_every_mapped_id_is_in_that_languages_cast_table():
    data = json.loads(casting.ROLES.read_text(encoding="utf-8"))
    for lang in ("en", "hi"):
        known = set(studio.cast_ids(lang))
        for row in data[lang]:
            assert set(row["ids"]) <= known, (lang, row["ids"])
            assert row["one"] or row["many"], row


def test_people_words_become_exact_ids_with_literal_counts():
    need = casting.needs(script("Three robbers broke into the bank at night.", "The banker called the sheriff."), "en")
    assert [(x["ids"], x["beat"]) for x in need] == [(["robber", "robber2", "robber3"], 0), (["banker"], 1), (["cop"], 1)]
    assert casting.needs(script("The thieves ran."), "en")[0]["ids"] == ["robber", "robber2", "robber3"]   # M10: robbers = 3
    assert casting.needs(script("The bankers laughed."), "en")[0]["ids"] == ["banker"]                   # only ids that exist
    assert casting.needs(script("Shoppers lined up."), "en") == []                                       # crowd = extras
    assert casting.needs(script("Two thieves ran."), "en")[0]["ids"] == ["robber", "robber2"]
    assert casting.needs(script("The bakery cooked the books for the cashless shop."), "en") == []      # whole words only (M12)


def test_hindi_matches_captions_and_devanagari():
    need = casting.needs(script("चायवाले ने कहा", "दादी हंसने लगीं", captions=["chaiwale ne kaha", "dadi hansne lagin"]), "hi")
    assert [x["ids"] for x in need] == [["chaiwala"], ["dadi"]]
    assert casting.needs(script("बच्चे हंसने लगे"), "hi") == []          # a plural crowd = the scene's extras
    assert casting.needs(script("बच्चा हंसा"), "hi")[0]["ids"] == ["bachcha"]
    assert casting.needs(script("pandit ji aaye"), "en") == []          # English rows never read Hindi words


def test_enforce_recasts_only_by_role_name_and_reports_the_rest():
    plan = {"cast": {"hero": "goldman", "thief": "youngman", "clerk": "man", "wife": "woman"},
            "beats": [{"people": [{"role": "hero"}, {"role": "clerk"}, {"role": "thief"}]}, {"people": [{"role": "wife"}]}]}
    out, fixes, problems = casting.enforce(plan, script("Three robbers broke in.", "His wife waited."), "en")
    assert out["cast"] == {"hero": "goldman", "thief": "robber", "clerk": "man", "wife": "woman"}   # no stand-in guess
    assert fixes == ['FIX cast thief: youngman -> robber (the narration says "robbers")']
    assert problems == ['beat 1 says "robbers": cast a role as robber2 and show them in that beat',
                        'beat 1 says "robbers": cast a role as robber3 and show them in that beat']
    assert plan["cast"]["thief"] == "youngman"                          # the input plan is not changed


def test_the_hero_named_by_the_word_keeps_their_look():
    plan = {"cast": {"inventor": "goldman", "wife": "woman"}, "beats": []}   # "Goldman the inventor" (M15)
    assert casting.enforce(plan, script("The inventor laughed."), "en") == (plan, [], [])


def test_longest_phrase_wins_and_verbs_are_not_people():
    assert [x["ids"] for x in casting.needs(script("A construction worker fell."), "en")] == [["builder"]]
    assert casting.needs(script("People judge him and cook dinner."), "en") == []
    assert [x["ids"] for x in casting.needs(script("The judge laughed."), "en")] == [["judge"]]
    assert [x["ids"] for x in casting.needs(script("बैंक मैनेजर ने मना किया"), "hi")] == [["bank_babu"]]


def test_studio_wiring_hint_strict_and_test_mode(monkeypatch):
    s = {"title": "t", "language": "en", "scenes": [{"line": "Three robbers broke in."}]}
    plan = {"cast": {"hero": "goldman"}, "beats": []}
    hint = {"studio": {}}
    p, notes, block = studio.cast_check(hint, plan, s)
    assert block == [] and sum(n.startswith("CAST ") for n in notes) == 3          # default hint: warnings only
    strict = {"studio": {"exact_cast": "strict"}}
    assert len(studio.cast_check(strict, plan, s)[2]) == 3
    assert studio.cast_check(strict, plan, s, offline=True)[2] == []                # test mode never blocks
    seen = {}
    monkeypatch.setattr(studio, "_ask", lambda cfg, msgs, *a: seen.setdefault("ask", msgs[-1]["content"]) and {})
    studio.direct(hint, s, [{"start": 0, "end": 2, "words": [["Three", 0, 1]]}], ("freellm", None), None, None, None)
    assert "CAST EXACTLY THESE" in seen["ask"] and "robber, robber2, robber3" in seen["ask"]


def test_a_plan_that_already_casts_them_is_left_alone():
    plan = {"cast": {"hero": "banker"}, "beats": [{"people": [{"role": "hero"}]}]}
    assert casting.enforce(plan, script("The banker smiled."), "en") == (plan, [], [])


def test_director_is_told_the_exact_cast():
    b = casting.brief(casting.needs(script("Three robbers broke in."), "en"))
    assert "CAST EXACTLY THESE" in b and "robber, robber2, robber3" in b and "3 different people" in b
    assert casting.brief([]) == ""


def test_absent_compared_or_predicate_people_are_not_cast():
    en = lambda line: [x["ids"] for x in casting.needs(script(line), "en")]
    assert en("Nobody touched them. Not one single shopper.") == []
    assert en("No banker would lend him a cent.") == []
    assert en("He dressed like a pirate.") == []
    assert en("Ten years later he became a doctor.") == []
    assert en("He was a banker.") == []
    assert en("There was a banker in town.") == [["banker"]]          # existential = a new person
    assert en("Without a lawyer, he lost.") == []
    hi = lambda line: [x["ids"] for x in casting.needs(script(line), "hi")]
    assert hi("एक भी दादी नहीं आई") == []
    assert hi("वो डॉक्टर बना") == []
    assert hi("दादी हंसने लगीं") == [["dadi"]]
    # a later real mention still counts after an absent one
    need = casting.needs(script("No banker would help.", "Then the banker laughed."), "en")
    assert [(x["ids"], x["beat"]) for x in need] == [(["banker"], 1)]
