"""A free model's script: only named lines change, the best version stays, a second reader looks for broken sentences and invented facts."""
import json

from pipeline import free_story as fs

S = {"lines": [{"id": "l1", "text": "A builder mailed bricks."}, {"id": "l2", "text": "The whole bank was built of them."}, {"id": "l3", "text": "It stands."}], "plant": {"line": "l1", "object": "brick"}, "twist": "l2"}
FACTS = ["Only the outer bricks were mailed."]


def model(reads, patches, log=None):
    r, p = iter(reads), iter(patches)

    def call(t):
        if log is not None:
            log.append(t)
        got = next(r) if "strict reader" in t else next(p)
        return got if isinstance(got, str) else json.dumps(got)
    return call


BAD = {"l2": {"clear": "yes", "invents": "yes", "why": "only the outer bricks"}}
OK = {i: {"clear": "yes", "invents": "no"} for i in ("l1", "l2", "l3")}


def test_only_the_named_line_changes():
    log = []
    s, bad, n = fs.improve(S, "TASK", FACTS, "en", model([BAD, OK], [{"lines": {"l2": {"text": "Its outer wall was built of them."}, "l9": {"text": "x"}, "l3": {"text": " "}}}], log))
    assert (bad, n) == ([], 1) and [x["text"] for x in s["lines"]] == ["A builder mailed bricks.", "Its outer wall was built of them.", "It stands."]
    assert "1. Only the outer bricks" in log[0] and "l2 says what no fact says: only the outer bricks" in log[1] and S["lines"][1]["text"].startswith("The whole")


def test_a_repair_that_makes_it_worse_is_thrown_away():
    worse = {**BAD, "l1": {"clear": "no", "invents": "yes", "why": "?"}}
    s, bad, n = fs.improve(S, "T", FACTS, "en", model([BAD, worse, BAD, OK], [{"lines": {"l1": "Brick he."}}, "no json", {"lines": {}}, {"lines": {"l3": "It is there."}}, {"lines": {"l2": "Its face was."}}]), rounds=5)
    assert s["lines"][0]["text"] == "A builder mailed bricks." and bad == [] and n == 5


def test_the_counted_findings_stay_and_the_reader_can_only_add():
    s, bad, n = fs.improve(S, "T", FACTS, "en", model([OK, OK, OK], [{"lines": {"l1": "One."}}, {"lines": {"l1": "Two."}}]), check=lambda j: ["169 words, wanted 172"], rounds=2)
    assert bad == ["169 words, wanted 172"] and n == 2
    assert fs.improve(S, "T", FACTS, "en", model(["sorry"], []), check=lambda j: [], rounds=2) == (S, [], 0)      # no reader: the counted checks and the judge remain
    assert fs.improve(S, "T", FACTS, "en", model(["sorry", "sorry"], [{"lines": {"l1": "One."}}]), check=lambda j: ["x"], rounds=1)[1] == ["x"]


def test_plant_and_twist_move_only_to_lines_that_exist():
    assert fs.patched(S, {"twist": "l3", "plant": {"line": "l8", "object": "x"}}) == {**S, "twist": "l3"}


def test_a_made_up_story_may_have_new_details():
    from pipeline import director

    own, true = (director.questions_of({"step": "script", "story": s}) for s in ({"own": "made up"}, {}))
    assert len(own) == len(true) and director.OWN_STORY in own and director.OWN_STORY not in true and sum(a != b for a, b in zip(own, true, strict=True)) == 1
    assert fs.READ.count("\ninvents: ") == 1      # studio.second_reader changes this line for a made-up story
