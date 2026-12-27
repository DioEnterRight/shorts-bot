"""Everything after the camera plan once, without a model and without a graphics card: does each step of an installed skill really run? The film is the engine's own 6 second fixture (a man takes a parcel, hands it
over, his friend sits down), drawn tiny. The buyer's and the judge's yes are skipped here on purpose: this test is about the machinery, never about a film's quality.
  <studio>/.venv/python smoke.py <studio folder> [--no-voice]        (from anywhere; the studio needs its full setup)
"""
import contextlib
import io
import json
import os
import shutil
import sys
import time
import traceback
from argparse import Namespace
from pathlib import Path

HOME = Path(sys.argv[1]).resolve()
os.chdir(HOME)
sys.path.insert(0, str(HOME))
os.environ["ORG_SOFT"] = "1"
import studio as S
from desk import brain, marks

NAME, DONE = "smoke", []


def step(name: str, fn, *a):
    t = time.time()
    try:
        r = fn(*a)
        DONE.append((name, "ok", r))
    except brain.Waiting as w:
        asks = sorted(set(brain.HERE["open"]))
        pics = [len(list(q.with_name(q.name.split(".")[0]).glob("*"))) for q in asks]
        DONE.append((name, "ok" if asks and all(pics) else "FAILED", f"waits for a reader: {len(asks)} questions, pictures {pics}, the first {w.ask.stat().st_size // 1000} kB"))
    except BaseException as e:  # noqa: BLE001 - SystemExit too: every step is tried, the whole list is the result
        DONE.append((name, "FAILED", f"{type(e).__name__}: {str(e)[:300]}"))
        if not isinstance(e, SystemExit):
            traceback.print_exc()
    print(f"=== {DONE[-1][1]:6} {name} ({time.time() - t:.0f} s) {str(DONE[-1][2])[:200]}", flush=True)


def tells_repair(ep):
    """Five seconds of film are short for music: a check may fail. Then every failed check must say its repair."""
    try:
        S.final_sound(ep)
        return "every check passed"
    except SystemExit:
        bad = [c for c in S.load(ep / "audio" / "mix_report.json")["checks"] if not c["ok"]]
        assert bad and all(c["fix"] for c in bad)
        return f"told the repair of: {', '.join(c['check'] for c in bad)}"


def in_the_floor(S, ep) -> str:
    """The same film with one man half a metre lower: the machine must say so, a judge may overlook it."""
    page, seen = (ep / "film.js").read_text(encoding="utf-8"), []
    for bad in (False, True):
        (ep / "film.js").write_text(page.replace("if (bad === 'sunk')", "if (true)") if bad else page, encoding="utf-8")
        S.c_precheck(Namespace(video=NAME))
        seen.append([str(f) for f in S.load(S.qc(ep) / "stagecheck.json")["findings"] if f["rule"] == "sunk"])
    (ep / "film.js").write_text(page, encoding="utf-8")
    assert not seen[0], f"nobody is in the floor: {seen[0]}"
    assert seen[1], "a man half a metre in the floor was not named"
    return seen[1][0][:160]


def no_notes(S, ep) -> str:
    said = io.StringIO()
    try:
        with contextlib.redirect_stdout(said):
            S.c_draw(Namespace(video=NAME, stage="rough"))
    except SystemExit:
        if "maker_notes.json is missing" in said.getvalue():
            return "stopped as it should"
        print(said.getvalue())
        raise
    raise AssertionError("it was drawn without the maker's notes")


def opens_and_closes(ep):
    """The x-ray band on a box with a glowing ball in it, three pictures: closed, open, closed. Measured: the middle one differs a lot, the last one is the first again."""
    import numpy as np
    from PIL import Image

    d = S.qc(ep) / "inside"
    S.must("node", "tools/render.mjs", S.page(ep), "--q", "m=props/test_open&s=1", "--stills", "1.0,2.0,3.0", "--dir", d.relative_to(S.WS).as_posix())
    a, b, c = (np.asarray(Image.open(p).convert("RGB"), dtype=float) for p in sorted(d.glob("t*.jpg"))[:3])
    opened, closed = np.abs(a - b).max(axis=2) > 40, np.abs(a - c).max(axis=2) > 40
    warm = ((b[..., 0] > b[..., 2] + 60) & opened).mean()
    assert opened.mean() > .004 and warm > .0003 and closed.mean() < opened.mean() / 20, f"changed {opened.mean():.4f}, glowing {warm:.5f}, not closed again {closed.mean():.4f}"
    return f"changed {opened.mean():.1%} of the picture, {warm:.2%} glow inside, closed again"


def shows_the_thing(ep):
    """The four pictures are there, and the red box is really in every one of them."""
    import numpy as np
    from PIL import Image

    S.c_thing(Namespace(video=NAME, do="shoot", module="props/test_box.js"))
    red = []
    for p in sorted((S.qc(ep) / "things" / "test_box").glob("t*.jpg")):
        x = np.asarray(Image.open(p).convert("RGB"), dtype=float)
        red.append(float(((x[..., 0] > 1.6 * x[..., 1]) & (x[..., 0] > 1.6 * x[..., 2]) & (x[..., 0] > 60)).mean()))
    assert len(red) == 4 and min(red) > .02, f"the box is not in the picture: {red}"
    return "the box fills " + ", ".join(f"{r:.0%}" for r in red) + " of its pictures"


def small(ep, q, t0, t1, out):      # the same program, a small picture and four of the seconds
    out.parent.mkdir(parents=True, exist_ok=True)
    S.must("node", "../ours/gpu/render_gpu.mjs", S.page(ep), "--fps", "6", "--q", "s=.2", "--t0", f"{t0:.3f}", "--t1", f"{t1:.3f}", "--out", out.relative_to(S.WS).as_posix())


def main() -> int:
    ep = S.WS / "episodes" / NAME
    for d in (ep, S.qc(ep), S.work(ep), S.OUT / NAME):
        shutil.rmtree(d, ignore_errors=True)
    voice = "edge:" + S.load(S.OURS / "sound" / "voices.json")[S.LANG]["edge"]["voice"]
    S.c_new(Namespace(video=NAME, topic="a parcel changes hands", voice=voice, style="object_road", mood="calm", niche=None))
    S.need, S.passed, S.approved = (lambda *a: None), (lambda *a: True), (lambda *a: True)
    d = S.desk()
    text = "एक आदमी पार्सल उठाता है, और अपने दोस्त को देता है, जो उसे नीचे रखकर बैठ जाता है।" if S.LANG == "hi" else "A man takes a parcel and hands it to his friend, who puts it down and sits."
    line = {"id": "l1", "text": text, "shows": ["parcel"], "place": "amb_kitchen"} | ({"roman": "Ek aadmi parcel uthaata hai, aur apne dost ko deta hai, jo use neeche rakhkar baith jaata hai."} if S.LANG == "hi" else {})
    S.dump(ep / "lines.json", {"lang": S.LANG, "niche": "trick", "story": "own", "mood": ["calm"], "key_word": 3, "lines": [line], "plant": {"line": "l1", "object": "parcel"}, "twist": "l1",
                               "payoff": {"line": "l1", "object": "parcel"}, "cast": ["man", "friend"], "facts": ["a man gives a parcel to a friend"], "sources": ["own story"], "models": []})
    (ep / "design.md").write_text("A man gives a parcel to a friend. needs: parcel, two crates, a stool.\n", encoding="utf-8")
    fixture = S.OURS / "tests" / "stage_fixture"
    if "--no-voice" in sys.argv:
        print("no voice in this run")
    else:
        step("voice", lambda: S.c_voice(Namespace(video=NAME, voice="", ok=None, said=None, second=False)))
    from desk import persons

    print(f"  other people's voices: ffmpeg {'has' if persons.has_rubberband() else 'has no'} rubberband", flush=True)
    S.pencil()
    step("look: engine and library into the video", lambda: S.c_look(Namespace(video=NAME, anchor=None, plan=True)))
    step("the starting page draws as it is", lambda: S.c_stills(Namespace(video=NAME, times="1.0")))
    tl = S.load(ep / "timeline.json") if (ep / "timeline.json").exists() else None
    shutil.copyfile(fixture / "film.js", ep / "film.js")
    if tl is None or not (ep / "audio" / "vo.wav").exists():
        shutil.copyfile(fixture / "timeline.json", ep / "timeline.json")
    step("the film's things", lambda: S.must("node", "tools/new-episode.mjs", NAME, "--add", "sets/kitchen.js,props/guard_post.js"))
    step("stills", lambda: S.c_stills(Namespace(video=NAME, times="0.5,2.0")))
    step("precheck", lambda: S.c_precheck(Namespace(video=NAME)))
    step("a man in the floor is named", lambda: in_the_floor(S, ep))
    # the fixture is no finished film, so the machine's rules name faults and no judge would ever be asked. From here on they count as passed: what is tested is whether every later step reaches its judge
    S.c_precheck = lambda a: 0
    d.machine_verdict = lambda ev, strict=False: {"verdict": "pass", "fixes": [], "problems": 0, "doubts": [], "skipped": [], "strict": strict, "work": S.WHO}
    plain, S.draw = S.run, small
    S.run = lambda *c, **k: 0 if "--assert" in c else plain(*c, **k)
    judge = lambda name: lambda: S.c_judge(Namespace(video=NAME, step=name, anyway=False))
    for stage in ("look", "rough", "mid", "final"):
        if stage == "final":
            step("the final's sound", tells_repair, ep)
            S.final_sound = lambda ep: None
        if stage != "look":
            if stage == "rough":
                step("no draw without the maker's notes", lambda: no_notes(S, ep))
                S.dump(ep / "maker_notes.json", {"notes": [{"id": "M1", "line": "l1", "shot": "the parcel changes hands", "from": .5, "to": 1.5, "looks": "the parcel seems to float", "meant": "a hand holds it from behind",
                                                            "proof": "film.js hand track of the fixture"}]})
            step(f"draw the {stage}", lambda stage=stage: S.c_draw(Namespace(video=NAME, stage=stage)))
            brain.HERE["folder"], brain.HERE["open"] = S.qc(ep) / "judge", []
            step(f"read the whole {stage} in parts", lambda stage=stage: S.watch(ep, stage, S.qc(ep) / f"film_judge_{stage}"))
        brain.HERE["open"] = []
        step(f"judge the {stage}", judge(stage))
    step("the buyer's channel and end card", lambda: marks.apply(ep / "out" / "final.mp4", ep / "out" / "final_channel.mp4", "@tester", "Would you have opened the parcel?"))
    step("the last measurement", lambda: marks.measure(ep / "out" / "final_channel.mp4", low=1))
    step("thumbnail", lambda: (S.must("node", "tools/render.mjs", S.page(ep), "--q", "nocap=1&s=2", "--stills", "2.00", "--dir", f"qc/{NAME}/thumb"),
                               S.must(sys.executable, S.TOOLS / "thumb.py", ep, "--still", next((S.qc(ep) / "thumb").glob("t*.*")), "--hero", ".2,.3,.4,.5", "--prop", ".45,.5,.15,.12", "--words", "ONE *PARCEL*", "--option", next(iter(S.load(S.OURS / "variety" / "thumb.json")["options"])))))
    # a new thing and its show page exactly as guide/new_thing.md tells it
    view = "{ pos: [.7, .55, 1.1], look: [0, .15, 0], fov: 36 }"
    (ep / "props" / "test_box.js").write_text("import * as THREE from 'three';\nexport async function build(ctx, o = {}) { const group = new THREE.Group(); group.name = 'test box'; const m = new THREE.Mesh(new THREE.BoxGeometry(.4, .3, .3).translate(0, .15, 0),"
        " new THREE.MeshStandardMaterial({ color: '#c0392b', roughness: .8 })); m.castShadow = m.receiveShadow = true; group.add(m); o.parent?.add(group); return { group }; }\n"
        "export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });\n"
        f"  return stage(ctx, K, {{ kind: 'counter', views: [{view}, {{ pos: [-.8, .5, 1], look: [0, .15, 0], fov: 36 }}, {{ pos: [0, .9, 1], look: [0, .15, 0], fov: 36 }}, {{ pos: [.3, .3, .6], look: [0, .15, 0], fov: 36 }}] }}); }}\n", encoding="utf-8")
    step("a new thing: its pictures", lambda: shows_the_thing(ep))
    (ep / "props" / "test_open.js").write_text("import * as THREE from 'three';\nimport * as XRAY from '../kit/xray.js';\nimport { build as box } from './test_box.js';\n"
        "export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), K = await box(ctx, { parent: ctx.scene }); K.group.updateMatrixWorld(true);\n"
        "  const X = XRAY.build(ctx); X.shell(K.group); X.solid(new THREE.SphereGeometry(.07, 24, 16), { pos: [0, .15, 0] });\n"
        f"  const v = {view}, P = await stage(ctx, K, {{ kind: 'counter', views: [v, v, v, v] }});\n"
        "  return { ...P, update(ts, tc) { P.update(ts, tc); X.set({ x: 0, hw: .16, k: Math.round(ts) === 2 ? 1 : 0, gate: 0 }); } }; }\n", encoding="utf-8")
    step("see inside: outside, open, closed again", lambda: opens_and_closes(ep))
    print("\nSMOKE " + json.dumps({"skill": S.CFG["skill"], "steps": len(DONE), "failed": [n for n, s, _ in DONE if s != "ok"]}))
    return int(any(s != "ok" for _, s, _ in DONE))


if __name__ == "__main__":
    raise SystemExit(main())
