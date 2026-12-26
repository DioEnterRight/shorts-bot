"""Everything after the camera plan once, without a model and without a graphics card: does each step of an installed skill really run? The film is the engine's own 6 second fixture (a man takes a parcel, hands it
over, his friend sits down), drawn tiny. The buyer's and the judge's yes are skipped here on purpose: this test is about the machinery, never about a film's quality.
  <studio>/.venv/python smoke.py <studio folder> [--no-voice]        (from anywhere; the studio needs its full setup)
"""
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
        DONE.append((name, "ok", f"waits for a reader: {len(set(brain.HERE['open']))} questions, the first {w.ask.stat().st_size // 1000} kB"))
    except BaseException as e:  # noqa: BLE001 - SystemExit too: every step is tried, the whole list is the result
        DONE.append((name, "FAILED", f"{type(e).__name__}: {str(e)[:300]}"))
        if not isinstance(e, SystemExit):
            traceback.print_exc()
    print(f"=== {DONE[-1][1]:6} {name} ({time.time() - t:.0f} s) {str(DONE[-1][2])[:200]}", flush=True)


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
    S.pencil()
    step("look: engine and library into the video", lambda: S.c_look(Namespace(video=NAME, anchor=None, plan=True)))
    tl = S.load(ep / "timeline.json") if (ep / "timeline.json").exists() else None
    shutil.copyfile(fixture / "film.js", ep / "film.js")
    if tl is None or not (ep / "audio" / "vo.wav").exists():
        shutil.copyfile(fixture / "timeline.json", ep / "timeline.json")
    step("the film's things", lambda: S.must("node", "tools/new-episode.mjs", NAME, "--add", "sets/kitchen.js,props/guard_post.js"))
    step("stills", lambda: S.c_stills(Namespace(video=NAME, times="0.5,2.0")))
    step("precheck", lambda: S.c_precheck(Namespace(video=NAME)))
    step("judge the look", lambda: S.c_judge(Namespace(video=NAME, step="look", anyway=False)))
    S.draw = small
    brain.HERE["folder"] = S.qc(ep) / "judge"
    step("draw the rough", lambda: S.c_draw(Namespace(video=NAME, stage="rough")))
    step("read the whole rough in parts", lambda: S.watch(ep, "rough", S.qc(ep) / "film_judge"))
    step("judge the rough", lambda: S.c_judge(Namespace(video=NAME, step="rough", anyway=False)))
    step("draw the mid", lambda: S.c_draw(Namespace(video=NAME, stage="mid")))
    step("judge the mid", lambda: S.c_judge(Namespace(video=NAME, step="mid", anyway=False)))
    step("the final's sound", lambda: S.must(sys.executable, "-m", "desk.org_sound", "mix", ep, "--stage", "final", cwd=S.ROOT))
    step("the final's picture and sound together", lambda: S.mux(ep, ep / "out" / "mid_picture.mp4", ep / "audio" / "mix.wav", ep / "out" / "final.mp4"))
    step("the buyer's channel and end card", lambda: marks.apply(ep / "out" / "final.mp4", ep / "out" / "final_channel.mp4", "@tester", "Would you have opened the parcel?"))
    step("the last measurement", lambda: marks.measure(ep / "out" / "final_channel.mp4", low=1))
    step("thumbnail", lambda: (S.must("node", "tools/render.mjs", S.page(ep), "--q", "nocap=1&s=2", "--stills", "2.00", "--dir", f"qc/{NAME}/thumb"),
                               S.must(sys.executable, S.TOOLS / "thumb.py", ep, "--still", next((S.qc(ep) / "thumb").glob("t*.*")), "--hero", ".2,.3,.4,.5", "--prop", ".45,.5,.15,.12", "--words", "ONE *PARCEL*")))
    box = ep / "props" / "test_box.js"
    box.write_text("import * as THREE from 'three';\nexport function build() { const g = new THREE.Group(); g.name = 'test box'; const m = new THREE.Mesh(new THREE.BoxGeometry(.4, .3, .3).translate(0, .15, 0),"
                   " new THREE.MeshStandardMaterial({ color: '#9a6a3a' })); m.castShadow = true; g.add(m); return g; }\n"
                   "export async function demo(ctx) { ctx.scene.add(build()); return { dur: 4, camAt: () => [1.2, .9, 1.4, 0, .15, 0, 40] , update() {} }; }\n", encoding="utf-8")
    step("a new thing: its pictures", lambda: S.c_thing(Namespace(video=NAME, do="shoot", module="props/test_box.js")))
    print("\nSMOKE " + json.dumps({"skill": S.CFG["skill"], "steps": len(DONE), "failed": [n for n, s, _ in DONE if s != "ok"]}))
    return int(any(s != "ok" for _, s, _ in DONE))


if __name__ == "__main__":
    raise SystemExit(main())
