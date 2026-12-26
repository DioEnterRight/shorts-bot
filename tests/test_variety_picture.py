"""The drawn half of the variety engine (1f5): the caption styles (sz/ours/lib/caption_style.js) and the thumbnail layouts (sz/ours/tools/thumb.py)."""
import importlib
import itertools
import json
import shutil
import subprocess
from pathlib import Path

import pytest
from PIL import Image, ImageDraw

from pipeline import variety

ROOT = Path(__file__).parents[1]
STYLE = ROOT / "sz/ours/lib/caption_style.js"
PACK = ROOT / "sz/pack/plugin/skills/org-visual/engine/core/captions.js"
FONT = ROOT / "toon2d/fonts/Poppins-ExtraBold.ttf"      # the same letters on every computer
CAPTION, THUMB = (variety.menu_file(s)["options"] for s in ("caption", "thumb"))

# A page without a browser: a 2D context that writes down what reaches the canvas and with which settings.
PAGE = """
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [dir, job] = process.argv.slice(2), J = JSON.parse(job), out = {};
let ink = [];
const context = () => { let s = { m: [1, 0, 0], globalAlpha: 1 }; const stack = [];
  const px = () => +/([\\d.]+)px/.exec(s.font)[1];
  const put = kind => (txt, x, y) => ink.push([kind, txt, s.m[1] + s.m[0] * x, s.m[2] + s.m[0] * y, s.m[0], s.font, s.textAlign, s.textBaseline, s.lineJoin, s.globalAlpha,
    kind === 'fill' ? s.fillStyle : [s.strokeStyle, s.lineWidth, s.shadowColor, s.shadowBlur, s.shadowOffsetY]]);
  const own = { save() { stack.push({ ...s, m: [...s.m] }); }, restore() { s = stack.pop(); }, translate(x, y) { s.m[1] += s.m[0] * x; s.m[2] += s.m[0] * y; }, scale(a) { s.m[0] *= a; }, clearRect() { ink = []; },
    measureText: t => ({ width: t.length * px() * .62 }), strokeText: put('stroke'), fillText: put('fill'), beginPath() {}, fill() {},
    roundRect(x, y, w, h) { ink.push(['bar', s.m[1] + s.m[0] * x, s.m[2] + s.m[0] * y, s.m[0] * w, s.m[0] * h, s.fillStyle]); } };
  return new Proxy(own, { get: (o, k) => k in o ? o[k] : s[k], set: (o, k, v) => { s[k] = v; return true; } }); };
let layers = 0;
globalThis.document = { fonts: { add() {} }, body: { appendChild() { layers++; } }, createElement: () => ({ style: {}, getContext: context }) };
globalThis.FontFace = class { async load() {} };
const load = f => import(pathToFileURL(dir + '/' + f).href), L = await load('core/layout.js'), S = await load('lib/caption_style.js');
const seen = (cap, times) => times.map(t => { cap.draw(t); return [...ink]; });
if (J.pack) { const a = await (await load('core/captions.js')).makeCaptions(1080, 1920), b = await S.makeCaptions(1080, 1920, L, J.style); out.pack = seen(a, J.times); out.ours = seen(b, J.times);
  out.groups = [a.groups.map(g => [g.t0, g.t1, g.txt, g.end]), b.groups.map(g => [g.t0, g.t1, g.txt, g.end])]; }
if (J.styles) { out.styles = {}; for (const [k, p] of Object.entries(J.styles)) out.styles[k] = seen(await S.makeCaptions(1080, 1920, L, p), J.times); }
if (J.roman) { const { romanCaptions } = await load('lib/roman.js'); romanCaptions(L); out.roman = S.groupsOf(L.WORDS).map(g => [g.txt, g.key < 0 ? null : g.ws[g.key]]); }
if (J.bad) out.bad = J.bad.map(p => { try { S.checkStyle(p); return null; } catch (e) { return e.message; } });
if (J.hook) { out.hook = {}; globalThis.fetch = async u => ({ ok: J.hook.file !== null, json: async () => J.hook.file });
  for (const [k, q, shape] of J.hook.runs) { const Q = new URLSearchParams(q), calls = [], n = layers; ink = [];
    const api = shape === 'layers' ? { layers(t) { calls.push(['layers', t, this === api]); return [1]; } } : { update(ts, tc) { calls.push(['update', ts, tc]); } }, was = { ...api };
    const got = await S.captionStyle({ Q, W: 1080, H: 1920 }, L, api);
    if (shape === 'layers') got.layers(.5); else for (const ts of [.49, .5, .51]) got.update(ts, .5);
    out.hook[k] = { same: got === api, untouched: Object.keys(was).every(x => was[x] === api[x]), calls, nocap: Q.get('nocap'), layers: layers - n, drawn: ink.filter(i => i[0] === 'fill').map(i => i[1]) }; } }
fs.writeFileSync(dir + '/out.json', JSON.stringify(out));
"""
LINES = [("l1", "A plumber even opened a locked door for him."), ("l2", "In Europe, he paid three thousand dollars. And left")]


def words(lines, roman=None):
    out, t = [], .2
    for lid, text in lines:
        for i, w in enumerate(text.split()):
            out.append({"w": w, "t0": round(t, 3), "t1": round(t + .24, 3), "line": lid, **({"roman": roman[lid].split()[i]} if roman else {})})
            t += .26
        t += .5
    return out


@pytest.fixture
def page(tmp_path):
    if not shutil.which("node"):
        pytest.skip("needs node")
    for d in ("core", "lib"):
        (tmp_path / d).mkdir()
    (tmp_path / "package.json").write_text('{"type": "module"}')
    (tmp_path / "page.js").write_text(PAGE, encoding="utf-8")
    shutil.copy(PACK, tmp_path / "core/captions.js")
    for f in (STYLE, STYLE.with_name("roman.js")):
        shutil.copy(f, tmp_path / "lib")

    def run(ws=None, **job):
        (tmp_path / "core/layout.js").write_text(f"export const WORDS = {json.dumps(ws or words(LINES))};", encoding="utf-8")
        r = subprocess.run(["node", str(tmp_path / "page.js"), tmp_path.as_posix(), json.dumps(job)], capture_output=True, text=True, encoding="utf-8", check=False)
        assert r.returncode == 0, r.stderr
        return json.loads((tmp_path / "out.json").read_text(encoding="utf-8"))
    return run


TIMES = [round(i / 60, 4) for i in range(360)]


# ───────────────────────── captions ─────────────────────────
def test_both_menus_are_complete():
    assert variety.menu_problems("caption", CAPTION) == [] == variety.menu_problems("thumb", THUMB)
    assert all(10 <= len(m) <= 14 for m in (CAPTION, THUMB))


def test_the_packs_numbers_draw_the_packs_picture(page):
    got = page(pack=True, style=CAPTION["pack_white"]["p"], times=TIMES)
    assert got["groups"][0] == got["groups"][1]
    assert got["pack"] == got["ours"] and sum(map(bool, got["ours"])) > 200


def test_without_a_style_the_film_is_not_touched(page):
    got = page(hook={"file": None, "runs": [["film", "", "update"], ["hidden", "nocap=1", "layers"]]})["hook"]
    assert all(h["same"] and h["untouched"] and h["layers"] == 0 and not h["drawn"] for h in got.values())
    assert got["film"]["nocap"] is None          # main.js goes on to make the pack's captions


def test_with_a_style_our_layer_draws_and_the_packs_stays_off(page):
    got = page(hook={"file": CAPTION["gold_key"]["p"], "runs": [["update", "", "update"], ["layers", "", "layers"], ["hidden", "nocap=1", "update"], ["demo", "m=props/tin", "update"]]})["hook"]
    for k in ("update", "layers"):
        assert got[k]["nocap"] == "1" and got[k]["layers"] == 1 and got[k]["drawn"] == ["A plumber"]
    assert got["update"]["calls"] == [["update", ts, .5] for ts in (.49, .5, .51)] and got["layers"]["calls"] == [["layers", .5, True]]
    assert got["hidden"]["layers"] == got["demo"]["layers"] == 0 and got["hidden"]["untouched"] and got["demo"]["untouched"]


def test_the_same_time_gives_the_same_picture_in_any_order(page):
    styles = {k: o["p"] for k, o in CAPTION.items()}
    there = page(styles=styles, times=TIMES[:200])["styles"]
    back = page(styles=styles, times=TIMES[:200][::-1])["styles"]
    assert all(there[k] == back[k][::-1] for k in styles)
    assert len({json.dumps(v) for v in there.values()}) == len(styles)


def test_every_style_stays_in_the_band_and_off_the_sides(page):
    ws = words([("l1", "gypsy jumpingly"), ("l2", "Internationalisation"), ("l3", "WWWWW quaggy")])
    for k, frames in page(ws, styles={k: o["p"] for k, o in CAPTION.items()}, times=TIMES)["styles"].items():
        for ink in itertools.chain.from_iterable(frames):
            if ink[0] == "bar":
                assert ink[2] + ink[4] <= 1920 * .76 + .01 and ink[2] >= 1920 * .62, k
                continue
            _, txt, x, y, sc, font, align, base, *_ = ink
            size = float(font.split()[1][:-2]) * sc
            assert (align, base) == ("center", "middle")
            assert y - .38 * size >= 1920 * .62 and y + .36 * size <= 1920 * .76, (k, txt)
            half = len(txt) * size * .62 / 2
            assert x - half >= 105 and x + half <= 975, (k, txt)


def test_one_key_word_a_line_and_roman_captions(page):
    hi = [("l1", "पुडिंग मुफ़्त बाँट दी"), ("l2", "उसे दस लाख मील मिले")]
    got = page(words(hi, {"l1": "Pudding muft baant di", "l2": "Use das laakh meel mile"}), roman=True)["roman"]
    assert [g[1] for g in got if g[1]] == ["baant", "laakh"]
    assert "".join(g[0] for g in got).isascii() and all(len(g[0].split()) <= 2 for g in got)


def test_a_key_word_looks_like_its_option(page):
    at = [.2 + .26 * 6 + .2]             # "door" stands still
    got = page(styles={k: CAPTION[k]["p"] for k in ("pack_white", "gold_key", "big_punch", "coral_line")}, times=at)["styles"]
    fills = {k: {i[1]: (i[5], i[10]) for i in v[0] if i[0] == "fill"} for k, v in got.items()}
    assert fills["pack_white"] == {"door": ("800 74px CapFont", "#fff")} and fills["gold_key"]["door"][1] == "#FFC93C"
    assert fills["big_punch"]["door"][0].startswith("900 102.4") and [i[5] for i in got["coral_line"][0] if i[0] == "bar"] == ["#0b0b0d", "#FF7A66"]


def test_numbers_outside_the_limits_are_an_error(page):
    p = CAPTION["gold_key"]["p"]
    msgs = page(bad=[p, {**p, "size": 120}, {**p, "y": .5}, {**p, "pop": "spin"}, {**p, "accent": None}])["bad"]
    assert msgs[0] is None and [w in m for w, m in zip(("size 120", "y 0.5", "pop spin", "accent"), msgs[1:])] == [True] * 4


def _contrast(thumb, a, b):
    a, b = sorted((thumb._lum(tuple(int(c[i:i + 2], 16) for i in (1, 3, 5))) for c in (a, b)), reverse=True)
    return (a + .05) / (b + .05)


def test_caption_styles_differ_and_accents_read_on_the_outline(thumb):
    lim = variety.limits()["caption"] * variety.STRICTER
    assert all(variety.step_distance("caption", a["p"], b["p"]) >= lim for a, b in itertools.combinations(CAPTION.values(), 2))
    assert all(_contrast(thumb, o["p"]["accent"], "#0b0b0d") > 6 for o in CAPTION.values() if o["p"]["accent"])


# ───────────────────────── thumbnails ─────────────────────────
@pytest.fixture
def thumb(monkeypatch):
    monkeypatch.syspath_prepend(str(ROOT / "sz/ours/tools"))
    return importlib.import_module("thumb")


HERO, PROP = [.12, .27, .34, .38], [.54, .55, .12, .08]


@pytest.fixture(scope="module")
def still():
    """A person and a small object in a room, drawn by hand."""
    im = Image.new("RGB", (1080, 1920), "#8fa3b0")
    d = ImageDraw.Draw(im)
    for i in range(0, 1080, 90):
        d.rectangle((i, 0, i + 44, 1150), fill="#7c909e")
    d.rectangle((0, 1150, 1080, 1920), fill="#c9a06a")
    d.rectangle((160, 870, 470, 1248), fill="#7a1f34")
    d.ellipse((130, 518, 496, 900), fill="#ffffff", outline="#111111", width=10)
    d.rectangle((560, 1200, 740, 1500), fill="#6d3b1c")
    d.ellipse((583, 1056, 713, 1210), fill="#d2541b", outline="#111111", width=8)
    return im


TEXT = ["", "TEA", "FREE *TEA*", "ONE FREE *BAG*", "ONE FREE *TEA* BAG"]


@pytest.fixture(scope="module")
def made(still):
    import sys
    sys.path.insert(0, str(ROOT / "sz/ours/tools"))
    import thumb
    small = still.resize((540, 960))
    thumb_up, thumb.MAX_UP = thumb.MAX_UP, 7.2          # half a still for speed: the same crops
    try:
        return {k: thumb.compose(small, HERO, PROP, o["p"], TEXT[o["p"]["words"][0]], font=FONT) for k, o in THUMB.items()}
    finally:
        thumb.MAX_UP = thumb_up


def test_every_layout_works_and_they_are_apart_from_the_same_still(made, tmp_path):
    sig = {}
    for k, (im, info) in made.items():
        assert im.size == (1080, 1920)
        im.save(tmp_path / "t.png", compress_level=1)
        sig[k] = variety.thumb_signature(tmp_path / "t.png")
    lim = variety.limits()["thumb"] * variety.STRICTER
    near = min((variety.step_distance("thumb", sig[a], sig[b]), a, b) for a, b in itertools.combinations(sig, 2))
    assert near[0] >= lim, near
    assert {i["kind"] for _, i in made.values()} == {"crop", "split", "round"}


def test_hero_and_prop_land_in_the_layouts_boxes(thumb, made):
    for k in ("prop_giant", "prop_on_top", "split_face_over", "loupe", "round_low", "round_high"):
        _, info = made[k]
        (x, y), (tx, ty) = thumb._mid(info["prop"]), thumb._mid(thumb.px(THUMB[k]["p"]["prop"]))
        assert abs(x - tx) < 110 and abs(y - ty) < 190, k


def test_the_same_still_gives_the_same_thumbnail(thumb, still):
    p = THUMB["split_side"]["p"]
    a, b = (thumb.compose(still, HERO, PROP, p, "FREE *TEA*", font=FONT)[0] for _ in range(2))
    assert a.tobytes() == b.tobytes()


def _lettered(thumb, ground, fill, size, outline=None):
    im, m = Image.new("RGB", (1080, 1920), ground), Image.new("L", (1080, 1920), 0)
    f = thumb._font(FONT, size)
    ImageDraw.Draw(im).text((120, 700), "TWICE", font=f, fill=fill, anchor="ls", stroke_width=14 if outline else 0, stroke_fill=outline)
    if outline:
        ImageDraw.Draw(im).text((120, 700), "TWICE", font=f, fill=fill, anchor="ls")
    ImageDraw.Draw(m).text((120, 700), "TWICE", font=f, fill=255, anchor="ls")
    return thumb.readable(im, [m], thumb._cap(f))


@pytest.mark.parametrize("ground, fill, size, outline, why", [
    ("#203040", "#ffffff", 170, None, None), ("#f4f0e4", "#ffffff", 170, "#0b0b0d", None), ("#f4f0e4", "#FFC93C", 170, "#0b0b0d", None),
    ("#f4f0e4", "#ffffff", 170, None, "contrast"), ("#203040", "#34465a", 170, None, "contrast"), ("#203040", "#ffffff", 60, None, "high"),
])
def test_readable_at_phone_size(thumb, ground, fill, size, outline, why):
    bad = _lettered(thumb, ground, fill, size, outline)
    assert (not bad) if why is None else (len(bad) == 1 and why in bad[0]), bad


def test_refusals_say_what_to_change(thumb, still):
    def no(match, words="FREE *TEA*", hero=HERO, prop=PROP, img=still, accent="#FFC93C", **p):
        with pytest.raises(thumb.Refused, match=match):
            thumb.compose(img, hero, prop, {**THUMB["face_and_ring"]["p"], **p}, words, accent, FONT)
    no("takes 2-3", "ONE")
    no("mark one word only", "*FREE* *TEA*")
    no("Latin letters", "मुफ़्त चाय")
    no("not 9:16", img=still.crop((0, 0, 1080, 1080)))
    no("does not lie in the still", prop=[.9, .5, .3, .1])
    no("letters are", "INTERNATIONALISATION *PARLIAMENTARIANISM*")
    no("contrast", accent="#1a1a22")
    no("hero's head", hero=[.12, .0, .34, .38], scale="wide")
    no("has no words", text=None)


def test_command_line_reads_the_plan_and_writes_nothing_when_refused(thumb, still, tmp_path, capsys):
    (tmp_path / "variety").mkdir()
    (tmp_path / "variety/plan.json").write_text(json.dumps({"thumb": {"id": "split_side", "p": THUMB["split_side"]["p"]}}), encoding="utf-8")
    still.save(tmp_path / "still.jpg")
    args = [str(tmp_path), "--still", str(tmp_path / "still.jpg"), "--hero", ",".join(map(str, HERO)), "--prop", ",".join(map(str, PROP))]
    assert thumb.main([*args, "--words", "TEA"]) == 1 and "refused" in capsys.readouterr().err and not (tmp_path / "out").exists()
    assert thumb.main([*args, "--words", "free *tea*"]) == 0
    assert variety.thumb_signature(tmp_path / "out/thumb.png")
