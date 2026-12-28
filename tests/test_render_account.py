"""Films drawn on the render account: what leaves the PC, how the frames are shared out, how the film comes back. No network, no browser."""
from __future__ import annotations

import io
import json
import shutil
import subprocess
import tarfile
import urllib.error
from pathlib import Path

import pytest
import yaml

from pipeline import render_account as ra

ROOT = Path(__file__).resolve().parents[1]
FLOW = ROOT / "sz" / "ours" / "render_account" / "render-film.yml"


@pytest.fixture
def ep(tmp_path):
    ep = tmp_path / "ws" / "episodes" / "tin-key"
    for d in ("props", "tex", "audio", "out", "refs", "variety"):
        (ep / d).mkdir(parents=True)
    (ep.parents[1] / "package.json").write_text("{}", encoding="utf-8")
    (ep.parents[1] / "package-lock.json").write_text("{}", encoding="utf-8")
    for n in ("film.js", "index.html", "lines.json", "props/sack.js", "tex/a.jpg", "VERSION", "variety/plan.json"):
        (ep / n).write_text(n, encoding="utf-8")
    (ep / "lines.json").write_text(json.dumps({"lang": "en", "facts": ["a secret fact"], "sources": ["s"], "lines": [{"id": "l1", "text": "a", "picture": "a note"}]}), encoding="utf-8")
    (ep / "timeline.json").write_text(json.dumps({"film_dur": 6.1, "words": []}), encoding="utf-8")
    for n in ("audio/vo.wav", "out/hook.mp4", "refs/char.jpg", "props/voice.wav", "tex/dio.mp3", "design.md", "audio/timing.json"):
        (ep / n).write_text("private", encoding="utf-8")
    return ep


ALL = lambda ep, dur, ch: []
YES = lambda ep: (True, "ok")


def test_no_sound_and_nothing_private_leaves_the_pc(ep, tmp_path):
    tgz, o = ra.bundle(ep, [0, 1, 2], tmp_path / "b")
    names = tarfile.open(tgz).getnames()
    assert "ws/episodes/tin-key/lines.json" not in names                     # nothing in this film draws from it
    (ep / "film.js").write_text("const L = await (await fetch('./lines.json')).json();", encoding="utf-8")
    tgz, o = ra.bundle(ep, [0, 1, 2], tmp_path / "b")
    words = json.loads(tarfile.open(tgz).extractfile("ws/episodes/tin-key/lines.json").read())
    assert words == {"lang": "en", "lines": [{"id": "l1", "text": "a"}]} and "ws/episodes/tin-key/variety/plan.json" not in names        # an order is public: no facts, no notes, no plan
    assert {"ws/episodes/tin-key/film.js", "ws/episodes/tin-key/tex/a.jpg", "ws/package-lock.json", "ours/ci/film_render.mjs", "render_account.py"} <= set(names)
    assert not [n for n in names if n.endswith((".wav", ".mp3", ".mp4", ".md")) or "/audio/" in n or "/refs/" in n or "/out/" in n]
    assert o["frames"] == 183 and o["bundle_sha256"] == ra.sha256(tgz) and ra.film_sha(ep) == o["film_sha"]


def test_the_unpacked_order_is_the_same_film(ep, tmp_path, capsys):
    tgz, o = ra.bundle(ep, [0], tmp_path / "b")
    with tarfile.open(tgz) as t:
        t.extractall(tmp_path / "o", filter="data")
    shutil.copy(tmp_path / "b" / "order.json", tmp_path / "o")
    assert ra.main(["check", str(tmp_path / "o")]) == 0
    (tmp_path / "o/ws/episodes/tin-key/props/sack.js").write_text("other", encoding="utf-8")
    assert ra.main(["check", str(tmp_path / "o")]) == 1 and "ordered was" in capsys.readouterr().err
    r = subprocess.run(["python", "-I", str(tmp_path / "o" / "render_account.py"), "check", str(tmp_path / "o")], capture_output=True, text=True, check=False)
    assert r.returncode == 1 and "STOPPED" in r.stderr                  # it runs there alone, without the repository


def test_its_film_hash_is_the_gates_film_hash(ep):
    import sys

    sys.path.insert(0, str(ROOT / "sz" / "ours" / "tools"))
    import sz_rules

    assert ra.film_sha(ep) == sz_rules.film_sha(ep)


def test_no_order_without_gate_b(ep):
    said = []
    with pytest.raises(ra.Stopped, match="hook not passed"):
        ra.order(ep, gate=lambda e: (False, "hook not passed"), keep=ALL, tell=lambda *a: said.append(a))
    assert not said
    o = ra.order(ep, gate=YES, keep=ALL, tell=lambda *a: said.append(a))
    assert o["chunks"] == [0, 1, 2] and said[0][:3] == ("release", "create", f"film-order-{o['id']}") and "--prerelease" in said[0] and ra.drawn_by(ep) == "account"


def test_two_kinds_of_machine_never_mix(ep):
    with pytest.raises(ra.Stopped, match="do not mix"):
        ra.open_chunks(ep, keep=lambda *a: [0])                          # drawn on the PC before
    (ep / "out/chunks").mkdir()
    (ep / "out/chunks/drawn_by.txt").write_text("account", encoding="utf-8")
    assert ra.open_chunks(ep, keep=lambda *a: [0, 2]) == [1]             # after a repair: only the changed one
    sh = (ROOT / "sz/ours/tools/render_chunks.sh").read_text(encoding="utf-8")
    assert sh.index("drawn_by.txt") < sh.index("render_gpu.mjs")


def test_every_frame_is_drawn_once_and_every_machine_ends_in_time():
    n = 1350
    for counts in ({f: 11 for f in range(n)}, {f: 32 if 300 <= f < 420 else 7 for f in range(n)}, {f: 32 for f in range(n)}):
        runs = ra.share_out(counts, list(range(n)))
        assert [f for r in runs for f in r] == list(range(n))
        hours = [(sum(counts[f] + 1 for f in r) * ra.SUBFRAME_S * ra.SLOWEST + ra.SETUP_S) / 3600 for r in runs]
        assert max(hours) <= 5.31
    even = ra.share_out({f: 11 for f in range(n)}, list(range(n)))
    assert len(even) == ra.MACHINES["final"] and max(map(len, even)) - min(map(len, even)) <= 8 and 50 < sum((11 + 1) * ra.SUBFRAME_S * ra.SLOWEST for _ in range(n)) / 3600 < 65
    assert len(ra.share_out({f: 32 for f in range(n)}, list(range(n)))) > 15                 # too heavy for 15 runs: more runs, they wait their turn
    gap = ra.share_out({}, [*range(90), *range(180, 183)])
    assert all(r[-1] - r[0] == len(r) - 1 for r in gap)                                       # no run jumps over seconds that are not wanted


def test_the_plan_refuses_another_length():
    o = {"frames": 183, "dur": 6.1, "chunks": [2]}
    rows = {"frames": 183, "rows": [{"frame": f, "n": 6} for f in range(183)]}
    p = ra.plan(o, rows)
    assert (p[0]["frames"].split("-")[0], p[-1]["frames"].split("-")[1]) == ("180", "182") and len(p) == 3
    with pytest.raises(ra.Stopped, match="frames here"):
        ra.plan(o, dict(rows, frames=200))


def parts(root: Path, frames, renderer="ANGLE (llvmpipe)", chrome="158", q=ra.QUERY, broken=()):
    from PIL import Image

    root.mkdir(parents=True)
    rows = []
    for f in frames:
        b = io.BytesIO()
        Image.new("RGB", (1080, 1920), (f % 200, 60, 90)).save(b, "JPEG")
        (root / f"f{f:05d}.jpg").write_bytes(b.getvalue())
        rows.append({"frame": f, "jpg_sha": "0" if f in broken else ra.sha256(root / f"f{f:05d}.jpg")})
    (root / "manifest.jsonl").write_text("\n".join(map(json.dumps, rows)) + "\n", encoding="utf-8")
    (root / "shard.json").write_text(json.dumps({"renderer": renderer, "chrome_version": chrome, "q": q, "errors": [], "host": {"mesa": "26"}}), encoding="utf-8")


needs_ffmpeg = pytest.mark.skipif(not (shutil.which("ffmpeg") and shutil.which("ffprobe")), reason="needs ffmpeg")


@needs_ffmpeg
def test_there_and_back(ep, tmp_path):
    """Order -> frames of two machines -> chunk -> the PC takes it, and only when it is right."""
    said = []
    (ep / "out/chunks").mkdir()
    (ep / "out/chunks/drawn_by.txt").write_text("account", encoding="utf-8")
    o = ra.order(ep, gate=YES, keep=lambda *a: [0, 1], tell=lambda *a: said.append(a))      # chunk 2 = the last three frames
    away = tmp_path / "away"
    parts(away / "parts/part-0", [180, 181])
    parts(away / "parts/part-1", [182])
    res = ra.join(o, away / "parts", away / "film")
    assert res["missing"] == [] and res["done"][0]["frames"] == 3 and ra.shape(away / "film/c002.mp4") == (1080, 1920, 3)

    def take(name, tag, to):
        assert tag == f"film-{o['id']}"
        return Path(shutil.copy(away / "film" / name, to))
    ra.fetch(ep, take=take, tell=lambda *a: said.append(a))
    assert (ep / "out/chunks/c002.mp4").exists() and said[-1][:3] == ("release", "delete", f"film-order-{o['id']}")
    (away / "film/c002.mp4").write_bytes(b"damaged")
    (ep / "out/chunks/c002.mp4").unlink()
    with pytest.raises(ra.Stopped, match="fetched already"):
        ra.fetch(ep, take=take)
    (ep / "out/chunks/order.json").write_text(json.dumps(o), encoding="utf-8")
    with pytest.raises(ra.Stopped, match="damaged"):
        ra.fetch(ep, take=take, tell=lambda *a: said.append(a))
    assert not (ep / "out/chunks/c002.mp4").exists()
    (ep / "film.js").write_text("repaired", encoding="utf-8")
    with pytest.raises(ra.Stopped, match="has changed"):
        ra.fetch(ep, take=take)


def test_a_chunk_with_a_hole_is_named_not_joined(tmp_path):
    o = {"id": "x", "slug": "x", "film_sha": "s", "q": ra.QUERY, "dur": 6.1, "chunks": [2]}
    parts(tmp_path / "a/part-0", [180, 181, 182], broken=(181,))
    assert ra.join(o, tmp_path / "a", tmp_path / "fa")["missing"] == [2]
    parts(tmp_path / "b/part-0", [180, 181, 182], renderer="SwiftShader")
    r = ra.join(o, tmp_path / "b", tmp_path / "fb")
    assert r["missing"] == [2] and "SwiftShader" in r["bad"][0]
    parts(tmp_path / "c/part-0", [180, 181])
    parts(tmp_path / "c/part-1", [182], chrome="159")
    r = ra.join(o, tmp_path / "c", tmp_path / "fc")
    assert r["missing"] == [2] and "1 frames by another renderer (159" in " ".join(r["bad"])


@needs_ffmpeg
def test_two_renderers_never_hold_a_film_up_and_never_mix(tmp_path):
    """The largest group is joined, the rest is drawn again by the same kind; before, such a film was drawn for ever."""
    o = {"id": "x", "slug": "x", "film_sha": "s", "q": ra.QUERY, "dur": 6.1, "chunks": [1, 2]}
    parts(tmp_path / "p/part-0", range(90, 180))
    parts(tmp_path / "p/part-1", range(180, 183), chrome="159")
    r = ra.join(o, tmp_path / "p", tmp_path / "f")
    assert [d["chunk"] for d in r["done"]] == [1] and r["missing"] == [2] and r["renderer"] == ["158", "26"]
    r = ra.join(dict(o, like=["159", "26"]), tmp_path / "p", tmp_path / "g")      # pieces of that kind are on the PC already
    assert [d["chunk"] for d in r["done"]] == [2] and r["missing"] == [1]
    r = ra.join(o, tmp_path / "nothing", tmp_path / "h")
    assert r["done"] == [] and not list((tmp_path / "h").glob("*.mp4"))


def test_not_finished_is_no_error_of_the_film(ep):
    ra.order(ep, gate=YES, keep=ALL, tell=lambda *a: None)

    def nothing(name, tag, to):
        raise urllib.error.HTTPError("u", 404, "no", None, None)
    with pytest.raises(ra.Stopped, match="not finished yet"):
        ra.fetch(ep, take=nothing)


def test_the_other_accounts_file():
    t = FLOW.read_text(encoding="utf-8")
    y = yaml.safe_load(t)
    assert "secrets." not in t and "github.token" in t                                      # no key anywhere
    assert y["permissions"] == {"contents": "read"} and [k for k, j in y["jobs"].items() if (j.get("permissions") or {}).get("contents") == "write"] == ["film"]
    assert y["jobs"]["draw"]["strategy"]["max-parallel"].endswith(f"{ra.MACHINES['final']} }}}}") and ra.MACHINES["final"] + ra.MACHINES["mid"] <= 19 and y["jobs"]["draw"]["timeout-minutes"] * 60 > ra.JOB_S
    assert ra.HOME in t and f'renderer_setup.sh {ra.BACKEND} {ra.IMAGE}' in t and all(j["runs-on"] == ra.IMAGE for j in y["jobs"].values())
    assert not (ROOT / ".github/workflows/render-film.yml").exists()                        # here it would look for orders too
    assert ra.IMAGE in json.loads((ROOT / "sz/ours/ci/render_pins.json").read_text(encoding="utf-8"))["images"]
    sh = (ROOT / "sz/ours/tools/render_chunks.sh").read_text(encoding="utf-8")
    assert ra.QUERY in sh and "[chunk seconds = 3]" in sh and ra.CHUNK_S == 3


@pytest.mark.skipif(not shutil.which("ffmpeg"), reason="needs ffmpeg")
def test_a_rough_goes_there_whole_and_comes_back_as_one_film(ep, tmp_path):
    said = []
    o = ra.order(ep, gate=lambda e: (False, "no gate yet"), tell=lambda *a: said.append(a), stage="rough")
    assert o["q"] == "s=.5" and o["chunks"] == [0, 1, 2] and o["id"] != ra.bundle(ep, [0, 1, 2], tmp_path / "f")[1]["id"] and not (ep / "out" / "chunks").exists()
    parts(tmp_path / "p", range(o["frames"]), q=o["q"])
    ra.join(o, tmp_path / "p", tmp_path / "film")

    def take(name, tag, to):
        assert tag == f"film-{o['id']}"
        shutil.copy(tmp_path / "film" / name, to)
        return to
    ra.fetch(ep, take=take, tell=lambda *a: said.append(a), stage="rough")
    assert ra.shape(ep / "out" / "rough.mp4") == (1080, 1920, o["frames"]) and said[-1][:2] == ("release", "delete")
    with pytest.raises(ra.Stopped, match="drawn already"):
        ra.order(ep, tell=lambda *a: None, stage="rough")


def test_orders_wait_in_line_and_can_be_taken_back(ep):
    said = []
    o = ra.order(ep, tell=lambda *a: said.append(a), stage="mid")
    rows = [{"tagName": f"film-order-{o['id']}", "createdAt": "2026-12-26T11:00:00Z"}, {"tagName": "vid-1", "createdAt": "2026-12-26T09:00:00Z"}, {"tagName": "film-order-a", "createdAt": "2026-12-26T10:00:00Z"}]
    assert ra.line(lambda *a: json.dumps(rows)) == ["a", o["id"]]
    assert ra.drop(ep, lambda *a: said.append(a), "mid") == o["id"] and said[-1][:3] == ("release", "delete", f"film-order-{o['id']}")
    with pytest.raises(ra.Stopped):
        ra.drop(ep, lambda *a: None, "mid")


@needs_ffmpeg
def test_what_did_not_come_is_ordered_again_and_nothing_is_called_finished_before(ep, tmp_path, capsys):
    tells = []
    tell = lambda *a: tells.append(a)
    o = ra.order(ep, tell=tell, stage="mid")
    with pytest.raises(ra.Stopped, match="ordered already"):
        ra.order(ep, tell=tell, stage="mid")
    film = tmp_path / "film"
    take = lambda name, tag, to: Path(shutil.copy(film / name, to))
    ra.join(o, tmp_path / "none", film)
    assert ra.stands(o["id"], take).startswith("NOTHING DRAWN")
    assert ra.fetch(ep, take, tell, "mid")["missing"] == [0, 1, 2] and not (ep / "out/mid.mp4").exists()
    two = ra.order(ep, tell=tell, stage="mid")
    assert two["try"] == 2 and two["id"] != o["id"] and two["chunks"] == [0, 1, 2]                       # the same pieces, but another order: it is drawn
    parts(tmp_path / "p", range(180), q=two["q"])
    ra.join(two, tmp_path / "p", film)
    assert ra.stands(two["id"], take).startswith("PART, 2 of 3")
    ra.fetch(ep, take, tell, "mid")
    three = ra.order(ep, tell=tell, stage="mid")
    assert three["chunks"] == [2] and three["like"] == ["158", "26"]
    parts(tmp_path / "q", range(180, 183), q=three["q"])
    ra.join(three, tmp_path / "q", film)
    assert ra.stands(three["id"], take).startswith("COMPLETE")
    ra.fetch(ep, take, tell, "mid")
    assert ra.shape(ep / "out/mid.mp4")[2] == 183 and sum(t[:2] == ("release", "delete") for t in tells) == 3


def test_the_lane_is_in_the_name(ep):
    ids = [ra.order(ep, gate=YES, keep=ALL, tell=lambda *a: None, stage=s)["id"] for s in ("final", "rough", "mid")]
    assert [i.rsplit("-", 2)[1] for i in ids] == ["final", "rough", "mid"] and "-(rough|mid)-t[0-9]+$" in FLOW.read_text(encoding="utf-8")


def test_a_changed_note_redraws_nothing_and_a_changed_word_on_the_screen_does(ep):
    o = ra.order(ep, gate=YES, keep=ALL, tell=lambda *a: None, stage="mid")
    j = json.loads((ep / "lines.json").read_text(encoding="utf-8"))
    (ep / "lines.json").write_text(json.dumps(dict(j, facts=["another fact"])), encoding="utf-8")
    assert ra.draw_sha(ep) == o["there_sha"] and ra.film_sha(ep) != o["film_sha"]
    (ep / "timeline.json").write_text(json.dumps({"film_dur": 6.1, "words": [{"w": "new", "t0": 0, "t1": 1}]}), encoding="utf-8")
    assert ra.draw_sha(ep) != o["there_sha"]


def test_one_film_one_renderer(ep):
    d = ep / "out" / "chunks_mid"
    d.mkdir(parents=True)
    (d / "c000.mp4").write_bytes(b"x")
    (d / "renderer.json").write_text(json.dumps(["1.2.3", "20.0"]), encoding="utf-8")
    with pytest.raises(ra.Stopped, match="RENDERER HAS CHANGED"):
        ra.order(ep, tell=lambda *a: None, stage="mid")


def test_the_hash_covers_the_films_own_files_beside_film_js(ep):
    import sys

    sys.path.insert(0, str(ROOT / "sz" / "ours" / "tools"))
    import sz_rules

    both = lambda: (a := ra.film_sha(ep), sz_rules.film_sha(ep))[1] if ra.film_sha(ep) == sz_rules.film_sha(ep) else pytest.fail("the two hashes differ")
    (ep / "film.js").write_text("import { SET } from './world.js';\nimport './main.js';", encoding="utf-8")
    (ep / "world.js").write_text("export * from './things.js?v=2';", encoding="utf-8")
    for n in ("things.js", "main.js", "film_dry.js"):
        (ep / n).write_text("1", encoding="utf-8")
    seen = {both()}
    for n in ("world.js", "things.js"):                                  # loaded by the film, straight or through another file
        (ep / n).write_text((ep / n).read_text(encoding="utf-8") + "\n// moved", encoding="utf-8")
        seen.add(both())
    assert len(seen) == 3
    for n in ("film_dry.js", "main.js"):                                 # a dry run nothing loads; the engine's own file
        (ep / n).write_text("2", encoding="utf-8")
    assert both() in seen


def test_the_makers_papers_and_names_stay_on_the_pc(ep, tmp_path):
    for n in ("notes.json", "maker_notes.json", "meta.json", "kit_timeline.json"):
        (ep / n).write_text("{}", encoding="utf-8")
    (ep / "props" / "sack.js").write_text("// Dio: lower\nexport const audio = 1;", encoding="utf-8")
    to = ra.lean(ep, tmp_path / "lean")
    assert not [p.name for p in to.glob("*.json") if p.name != "timeline.json"]
    assert (to / "props" / "sack.js").read_text(encoding="utf-8") == "// the owner: lower\nexport const audio = 1;"


@pytest.mark.skipif(not shutil.which("node"), reason="needs node")
@pytest.mark.parametrize("name", ["SZ", "ORG"])
@pytest.mark.parametrize("both", [False, True])
def test_the_frame_counter_knows_both_names_of_the_engine(name, both, tmp_path):
    """28 Dec: a final stopped before its first frame, because the counter waited for window.ORG and the page published window.ORG."""
    js = tmp_path / "t.cjs"
    js.write_text(f"""
const any = () => new Proxy(function () {{}}, {{ get: (t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'prototype' ? {{}} : any(), apply: () => any(), construct: () => any(), set: () => true }});
globalThis.window = globalThis; window.__SZMODE = 'count'; globalThis.document = {{ createElement: any, querySelectorAll: () => [] }};
for (const n of ['HTMLCanvasElement', 'CanvasRenderingContext2D', 'OffscreenCanvas', 'OffscreenCanvasRenderingContext2D', 'HTMLImageElement', 'ImageBitmap', 'CanvasGradient', 'CanvasPattern']) globalThis[n] = class {{ getContext() {{ return any(); }} }};
(0, eval)(require('fs').readFileSync({json.dumps(str(ROOT / 'sz/ours/ci/fingerprint.js'))}, 'utf8'));
const h = {{ ctx: {{ scene: {{}}, render() {{ throw new Error('drawn'); }} }} }};
window.{name} = h; if ({json.dumps(both)}) window.{'ORG' if name == 'SZ' else 'SZ'} = h;
window.{name}.ctx.render(0, 0, 2); window.{name}.ctx.render(0, 1, 2);
console.log(window.__SZFP.subs, window.__SZHOOK || 'hooked', window.ORG === window.ORG);
""", encoding="utf-8")
    r = subprocess.run(["node", str(js)], capture_output=True, text=True, check=False)
    assert r.stdout.strip() == "2 hooked true", r.stdout + r.stderr[-600:]
