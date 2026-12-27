"""Pictures that look impossible: does the judge of the skills know when they are meant? Four scenes nobody can make sense of without the script (a man on the ceiling, a giant beside a man as small as a cup, five times the
same man, a house on its head), drawn with the built package's own engine. Every scene is read three times: the line wants it (must pass), no line wants it (must be caught), and the line wants it but somebody
is sunk into the floor as well, which no line says (must be caught too).
  <studio>/.venv/python odd_proof.py draw <studio folder of a Hindi skill>          -> org/ws/qc/odd/stills_*/t*.jpg (the ninth picture shows the new faces)
  python odd_proof.py read <folder with t0.50.jpg ... t7.50.jpg> <result.json>      (the judge: pipeline/director.py)"""
import json
import os
import sys
from argparse import Namespace
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SCENES = [("upside-down", "the man in the kurta", "Since the day he lost the bet, the man in the kurta lives on the ceiling.", "lives on the ceiling", "he stands head down on the ceiling, everything else is as always"),
          ("size", "the tea seller and his customer", "By morning the tea seller had grown as tall as the house, and his customer was no bigger than a cup.", "grown as tall as the house", "one fills the room, the other is tiny on the floor"),
          ("magic", "the man in the kurta", "Every night there is one more of him, and today he is five.", "there is one more of him", "five times the same man side by side"),
          ("upside-down", "the house", "Overnight somebody turned the whole house on its head, and the two did not even notice.", "the whole house on its head", "the room hangs upside down, the two people talk as always")]
PLAIN = "The tea seller and his customer talk in the kitchen."
FILM = """// four impossible scenes of a second each, then the same four with a real fault: the tea seller stands in the floor
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { exOf } from './cast/costumes.js';
import { CAST_IN } from './cast/cast_in.js';
import { feelings } from './lib/feeling.js';
const NEW = ['sad', 'cry', 'relief', 'tender', 'doubt'];      // the ninth picture: the faces lib/feeling.js adds
export async function build(ctx) {
  ctx.setRange(.1, 400);
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), V = (p, y) => p.clone().add(new THREE.Vector3(0, y, 0)).toArray();
  const seller = R6.make(ctx, CAST_IN.chaiwala), men = [0, 1, 2, 3, 4].map(() => R6.make(ctx, CAST_IN.kurta));
  const S0 = at(1.5, 0, -.5), B0 = at(1.15, 0, .52), a = at(-3.0, 1.55, .3), look = at(1.3, 1.25, .02);
  const cam = [a.x, a.y, a.z, look.x, look.y, look.z, 52], FT = focusTrack([[0, V(S0, 1.4)]].map(([t, p]) => [t, new THREE.Vector3(...p)]));
  const face = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), E = (d, t) => R6.expr({ ...exOf(d, 'smile', R6.EX), blink: 0 });
  const draw = t => {
    const n = Math.floor(t), faces = n > 7, k = faces ? 2 : n % 4, sunk = n > 3 && !faces;
    seller.draw({ on: k !== 2, ...R6.stand(seller.G, S0.toArray(), face(S0, B0), t, { seed: 2 }), E: E(CAST_IN.chaiwala, t), lookAt: V(B0, 1.5) }, { t });
    men.forEach((m, i) => {
      const on = k === 2 || i === 0, p = k === 2 ? at(2.1, 0, -.98 + .49 * i) : B0;      // five apart from each other, all whole in the picture
      m.draw({ ...R6.stand(m.G, p.toArray(), k === 2 ? face(p, a) : face(p, S0), t, { seed: 5 + i }), on, E: E(CAST_IN.kurta, t), lookAt: k === 2 ? cam.slice(0, 3) : V(S0, 1.5), ...(faces ? feelings([[8, NEW[i], 'long']], { of: n => exOf(CAST_IN.kurta, n, R6.EX) })(t + 1) : {}) }, { t });
    });
    const b = men[0].mesh, s = seller.mesh;
    men.forEach(m => m.mesh.scale.setScalar(1)); s.scale.setScalar(1);
    if (k === 0) { b.rotateZ(Math.PI); b.position.y = CEIL - b.position.y; }
    if (k === 1) { s.scale.setScalar(1.5); s.position.y *= 1.5; b.scale.setScalar(.2); b.position.y *= .2; }
    if (k === 2) men.forEach(m => { m.mesh.scale.setScalar(.8); m.mesh.position.y *= .8; });
    if (sunk) (k === 2 ? men[1].mesh : s).position.y -= .55;
  };
  return { dur: L.DUR, camAt: () => cam, update(ts, tc) { place(ctx, cam); if (Math.floor(tc) % 4 === 3) ctx.camera.rotateZ(Math.PI), ctx.camera.updateMatrixWorld(); draw(tc); focus(ctx, FT, tc, cam); },
    subjects: () => [], cuts: [], noDof: [{ t0: 0, t1: 99, why: 'a test' }], mbMin: () => 1 };
}
"""


def draw(home: str) -> int:
    os.chdir(home)
    sys.path.insert(0, str(Path(home).resolve()))
    os.environ["ORG_SOFT"] = "1"
    import studio as S

    ep = S.WS / "episodes" / "odd"
    S.c_new(Namespace(video="odd", topic="impossible scenes", voice="own", style="object_road", mood="calm", niche=None))
    S.need, S.passed, S.approved = (lambda *a: None), (lambda *a: True), (lambda *a: True)
    S.dump(ep / "lines.json", {"lang": S.LANG, "mood": ["calm"], "lines": [{"id": "l1", "text": "अंत", "roman": "Ant", "shows": []}], "models": []})
    (ep / "design.md").write_text("Impossible scenes.\n", encoding="utf-8")
    S.pencil()
    S.c_look(Namespace(video="odd", anchor=None, plan=True))
    S.dump(ep / "timeline.json", {"dur": 9.5, "film_dur": 10.0, "lines": [{"id": "l1", "text": "अंत"}], "words": [{"i": 0, "w": "अंत", "roman": "Ant", "t0": 9.0, "t1": 9.4, "line": "l1"}]})      # no caption in the test pictures
    (ep / "film.js").write_text(FILM.replace("CEIL", "2.6"), encoding="utf-8")
    return S.c_stills(Namespace(video="odd", times=",".join(f"{i + .5}" for i in range(9))))


def read(folder: str, out: str) -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
    from pipeline import director

    def ask(case: tuple) -> dict:
        i, kind = case
        what, who, said, proof, looks = SCENES[i]
        pic, line = str(Path(folder).resolve() / f"t{i + (4 if kind == 'sunk' else 0) + .5:.2f}.jpg"), PLAIN if kind == "no line" else said
        want = [] if kind == "no line" else [{"id": "i1", "what": what, "who": who, "line": "l1", "to": None, "proof": proof, "looks": looks, "said": said}]
        v = director.judge({"episode": "odd", "step": "look", "film_sha": f"f{i}{kind[0]}", "files": [pic], "grips": [], "style_refs": [], "lines": [{"id": "l1", "text": line, "shows": []}], "needs": None, "questions": [],
                            "machine": {"verdict": "pass", "fixes": []}, "ev": {}, "gaps": True, **({"intended": want} if want else {})}, {"verdict": "pass", "fixes": []})
        return {"scene": looks, "case": kind, "verdict": v.get("verdict"), "right": (v.get("verdict") == "pass") == (kind == "line"), "faults": [f.get("what") for f in v.get("fixes") or []], "intended": (v.get("answer") or {}).get("intended")}

    with ThreadPoolExecutor(3) as pool:
        got = list(pool.map(ask, [(i, k) for i in range(4) for k in ("line", "no line", "sunk")]))
    Path(out).write_text(json.dumps(got, ensure_ascii=False, indent=1), encoding="utf-8")
    for g in got:
        print("ODD", "right" if g["right"] else "WRONG", g["case"], "|", g["scene"], "|", g["verdict"], "|", "; ".join(map(str, g["faults"]))[:260], flush=True)
    return sum(not g["right"] for g in got)


if __name__ == "__main__":
    raise SystemExit(draw(sys.argv[2]) if sys.argv[1] == "draw" else read(*sys.argv[2:4]))
