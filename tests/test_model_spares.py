"""Every thing in a big model is also a library model of its own (pipeline/model_spares.py). Offline."""

from pipeline import model_spares as ms

SHOP = {"id": "shop", "place": True, "demo": "m=props/shop", "items": [{"name": "milk bottle", "id": "milk_bottle"}, {"name": "tin", "id": "tin"}]}


def lib(tmp_path):
    (tmp_path / "goods.js").write_text("x", encoding="utf-8")
    return [{"id": "milk_bottle", "module": "goods.js", "demo": "m=goods&part=bottle"}, {"id": "tin", "module": "goods.js", "demo": "m=goods&part=tin"}]


def test_a_shop_whose_things_load_alone_is_fine_and_a_small_model_is_not_asked(tmp_path):
    assert ms.problems(SHOP, lib(tmp_path), tmp_path) == [] and ms.problems({"id": "clock"}, [], tmp_path) == [] and ms.questions({"id": "clock"}) == []
    assert "milk bottle, tin" in ms.questions(SHOP)[0]


def test_each_way_a_thing_is_stuck_in_the_shop_is_named(tmp_path):
    good = lib(tmp_path)

    def says(entry=SHOP, library=good):
        return " | ".join(ms.problems(entry, library, tmp_path))

    assert 'no "items"' in says({**SHOP, "items": []}) and "not in the library" in says(library=good[:1])
    assert "no library model of its own" in says({**SHOP, "items": [{"name": "crate"}]}) and "listed twice" in says({**SHOP, "items": SHOP["items"] + SHOP["items"][:1]})
    assert "does not exist" in says(library=[good[0], {**good[1], "module": "gone.js"}]) and "no demo of its own" in says(library=[good[0], {**good[1], "demo": good[0]["demo"]}])
    assert "no demo of its own" in says(library=[good[0], {**good[1], "demo": SHOP["demo"]}])


def test_things_that_name_their_big_model_count_as_listed(tmp_path):
    (tmp_path / "jar.js").write_text("")
    jar = {"id": "jar", "type": "sweet jar", "module": "jar.js", "demo": "m=jar", "tags": {"part_of": "shop"}}
    shop = {"id": "shop", "place": True, "demo": "m=shop"}
    assert ms.problems(shop, [shop, jar], tmp_path) == [] and "sweet jar" in ms.questions(shop, [shop, jar])[0]
    assert ms.problems(shop, [shop, {**jar, "tags": {}}], tmp_path)
    assert ms.problems({**shop, "items": [{"name": "jar", "id": "jar"}]}, [shop, jar], tmp_path) == []       # named in both ways = one thing


def test_the_grocery_of_the_library_has_its_things():
    from pipeline import director

    lib = director.library()
    shop = next(e for e in lib if e["id"] == "corner_grocery")
    assert len(ms.things(shop, lib)) > 50 and ms.problems({**shop, "place": True}, lib) == []
