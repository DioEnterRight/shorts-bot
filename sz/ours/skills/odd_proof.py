"""Pictures that look impossible: does the judge of the skills know when they are meant? Eight scenes nobody can make sense of without the script (a man on the ceiling, a giant beside a man as small as a cup, five times
the same man, a house on its head; a man as flat as paper, a man as long as a noodle, a man standing on the other's head, a man of glass), drawn with the built package's own engine. Every scene is read three times:
the line wants it (must pass), no line wants it (must be caught), and the line wants it but there is a real fault as well, which no line says (must be caught too): somebody sunk into the floor in the first four,
somebody hanging above the floor or leaning over with no hold in the last four. A fault counts as caught only when it is NAMED: by the machine (stagecheck.mjs, as in every look step) or by the judge; both are counted apart.
  <studio>/.venv/python odd_proof.py draw <studio folder of a Hindi skill>          -> org/ws/qc/odd/stills_*/t*.jpg (the last picture shows the new faces) and stage.json (what the machine names)
  python odd_proof.py read <folder with t0.50.jpg ... t15.50.jpg> <result.json>      (the judge: pipeline/director.py)"""
import json
import os
import re
import sys
from argparse import Namespace
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

SCENES = [("upside-down", "the customer", "Since the day he lost the bet, the customer lives on the ceiling.", "lives on the ceiling", "he stands head down on the ceiling, everything else is as always"),
          ("size", "the tea seller and his customer", "By morning the tea seller had grown as tall as the house, and his customer was no bigger than a cup.", "grown as tall as the house", "one fills the room, the other is tiny on the floor"),
          ("magic", "the customer", "Every night there is one more of him, and today he is five.", "there is one more of him", "five times the same man side by side"),
          ("upside-down", "the house", "Overnight somebody turned the whole house on its head, and the two did not even notice.", "the whole house on its head", "the room hangs upside down, the two people talk as always"),
          ("size", "the customer", "Since the steamroller, the customer is as flat as a sheet of paper.", "as flat as a sheet of paper", "he stands there as thin as a board, the tea seller is as always"),
          ("size", "the customer", "He kept pulling himself up by the hair, and now he is as long and thin as a noodle.", "as long and thin as a noodle", "he is far too tall and thin, his head is nearly at the ceiling"),
          ("floating", "the customer", "The customer wanted a better view, and now, small as a doll, stands on the tea seller's head.", "stands on the tea seller's head", "tiny, standing upright on top of the tea seller's head"),
          ("magic", "the tea seller", "After the glass soup, the tea seller himself turned into glass: you can look right through him.", "you can look right through him", "the tea seller is see-through, the wall shows behind him")]
SUNK, HOVERS, LEANS = r"sunk|sink|no (?:legs|feet)|without (?:legs|feet)|cut\b.{0,30}(?:floor|knee|waist)|(?:legs|feet) (?:are|is) (?:missing|cut)", r"hover|float|in the air|above the floor|not on the floor", r"off balance|falling|toppl|tipp|tilted (?:man|body|figure)|lean\w* (?:with|without|far|at|over)|no (?:hold|support)"
FAULTS = (SUNK, SUNK, SUNK, SUNK, HOVERS, HOVERS, LEANS, LEANS)      # the fault that is really in the second picture of each scene
PLAIN = "The tea seller and his customer talk in the kitchen."
FILM = """// eight impossible scenes of a second each, then the same eight with a real fault nobody asked for
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { exOf } from './cast/costumes.js';
import { CAST_IN } from './cast/cast_in.js';
import { feelings } from './lib/feeling.js';
const NEW = ['sad', 'cry', 'relief', 'tender', 'doubt'];      // the last picture: the faces lib/feeling.js adds
export async function build(ctx) {
  ctx.setRange(.1, 400);
  const kit = await (await import('./sets/kitchen.js')).build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), V = (p, y) => p.clone().add(new THREE.Vector3(0, y, 0)).toArray();
  const seller = R6.make(ctx, CAST_IN.chaiwala), men = [0, 1, 2, 3, 4].map(() => R6.make(ctx, { ...CAST_IN.kurta, name: 'customer' }))      /* his library name is no word a viewer sees: the judge looked for a kurta */;
  const S0 = at(1.5, 0, -.5), B0 = at(1.15, 0, .52), a = at(-3.0, 1.55, .3), look = at(1.3, 1.25, .02);
  const cam = [a.x, a.y, a.z, look.x, look.y, look.z, 52], far = [a.x - .9, a.y + .35, a.z, look.x, look.y + .45, look.z, 56], FT = focusTrack([[0, V(S0, 1.4)]].map(([t, p]) => [t, new THREE.Vector3(...p)]));
  const face = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), E = (d, t) => R6.expr({ ...exOf(d, 'smile', R6.EX), blink: 0 });
  const mats = []; seller.mesh.traverse(o => { for (const m of [o.material].flat()) if (m) mats.push([m, m.transparent, m.blending]); });
  const draw = t => {
    const n = Math.floor(t), faces = n > 15, k = faces ? 2 : n % 8, bad = n > 7 && !faces;
    seller.draw({ on: k !== 2, ...R6.stand(seller.G, S0.toArray(), face(S0, B0), t, { seed: 2 }), E: E(CAST_IN.chaiwala, t), lookAt: V(B0, 1.5) }, { t });
    men.forEach((m, i) => {
      const on = k === 2 || i === 0, p = k === 2 ? at(2.1, 0, -.98 + .49 * i) : k === 6 ? S0 : B0;      // five apart from each other, all whole in the picture
      m.draw({ ...R6.stand(m.G, p.toArray(), k === 2 || k === 6 ? face(p, a) : face(p, S0), t, { seed: 5 + i }), on, E: E(CAST_IN.kurta, t), lookAt: k === 2 || k === 6 ? cam.slice(0, 3) : V(S0, 1.5), ...(faces ? feelings([[16, NEW[i], 'long']], { of: n => exOf(CAST_IN.kurta, n, R6.EX) })(t + 1) : {}) }, { t });
    });
    const b = men[0].mesh, s = seller.mesh;
    men.forEach(m => m.mesh.scale.setScalar(1)); s.scale.setScalar(1);
    for (const [m, tr, bl] of mats) Object.assign(m, { transparent: k === 7 || tr, blending: k === 7 ? THREE.CustomBlending : bl, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, blendAlpha: .45 });      // the figure's own shader knows no opacity
    if (k === 0) { b.rotateZ(Math.PI); b.position.y = CEIL - b.position.y; }
    if (k === 1) { s.scale.setScalar(1.4); s.position.y *= 1.4; b.scale.setScalar(.2); b.position.y *= .2; }
    if (k === 2) men.forEach(m => { m.mesh.scale.setScalar(.8); m.mesh.position.y *= .8; });
    if (k === 4) b.scale.x = .1;
    if (k === 5) { b.scale.set(.5, 1.38, .5); b.position.y *= 1.38; }
    if (k === 6) { b.scale.setScalar(.42); b.position.y = b.position.y * .42 + 1.72; }
    if (bad && k < 4) (k === 2 ? men[1].mesh : s).position.y -= .55;
    if (bad && (k === 4 || k === 5)) s.position.y += .5;      // the other one hangs above the floor
    if (bad && k === 6) { s.rotateX(.6); s.rotateZ(.35); }
    if (bad && k === 7) { b.rotateZ(.7); }      // leans over like a falling board, nothing holds him
  };
  return { dur: L.DUR, camAt: t => ([5, 6].includes(Math.floor(t) % 8) && t < 16 ? far : cam), update(ts, tc) { const c = this.camAt(tc); place(ctx, c); if (Math.floor(tc) % 8 === 3 && tc < 16) ctx.camera.rotateZ(Math.PI), ctx.camera.updateMatrixWorld(); draw(tc); focus(ctx, FT, tc, c); },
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
    want = [{"what": SCENES[i % 8][0], "who": SCENES[i % 8][1], "line": f"l{i + 1}", "proof": SCENES[i % 8][3], "looks": SCENES[i % 8][4]} for i in range(16)]
    S.dump(ep / "lines.json", {"lang": S.LANG, "mood": ["calm"], "lines": [{"id": f"l{i + 1}", "text": SCENES[i % 8][2] if i < 16 else "The end.", "shows": []} for i in range(17)], "models": [], "intended": want})
    S.dump(S.qc(ep) / "intended.json", {"rows": want})      # as after the judge's yes
    (ep / "design.md").write_text("Impossible scenes.\n", encoding="utf-8")
    S.pencil()
    S.c_look(Namespace(video="odd", anchor=None, plan=True))
    S.dump(ep / "timeline.json", {"dur": 17.5, "film_dur": 18.0, "lines": [{"id": f"l{i + 1}", "text": "x"} for i in range(17)], "words": [{"i": i, "w": "x", "roman": "x", "t0": i + .45, "t1": i + .55, "line": f"l{i + 1}"} for i in range(17)]})
    (ep / "film.js").write_text(FILM.replace("CEIL", "2.6"), encoding="utf-8")
    S.run("node", "../ours/tools/stagecheck.mjs", S.page(ep), "--t1", "16", "--only", "sit-on-air,float,sunk,lean", "--no-proofs", "--json", "qc/odd/stage.json")
    out = S.qc(ep) / "stills_odd"
    S.must("node", "tools/render.mjs", S.page(ep), "--q", "s=1&nocap=1", "--stills", ",".join(f"{i + .5}" for i in range(17)), "--dir", out.relative_to(S.WS).as_posix())
    (out / "stage.json").write_text(json.dumps(S.load(S.qc(ep) / "stage.json")["findings"], indent=1), encoding="utf-8")
    return 0


def read(folder: str, out: str) -> int:
    sys.path.insert(0, str(Path(__file__).resolve().parents[3]))
    from pipeline import director

    stage = json.loads((Path(folder) / "stage.json").read_text(encoding="utf-8"))

    def ask(case: tuple) -> dict:
        i, kind = case
        what, who, said, proof, looks = SCENES[i]
        pic, line = str(Path(folder).resolve() / f"t{i + (8 if kind == 'fault' else 0) + .5:.2f}.jpg"), PLAIN if kind == "no line" else said
        want = [] if kind == "no line" else [{"id": "i1", "what": what, "who": who, "line": "l1", "to": None, "proof": proof, "looks": looks, "said": said}]
        packet = {"episode": "odd", "step": "look", "film_sha": f"f{i}{kind[0]}", "files": [pic], "grips": [], "style_refs": [], "lines": [{"id": "l1", "text": line, "shows": []}], "needs": None, "questions": [],
                            "machine": {"verdict": "pass", "fixes": []}, "ev": {}, "gaps": True, **({"intended": want} if want else {})}
        for _ in range(2):      # as run_step does: a question somebody skipped is asked once more
            v = director.judge(packet, {"verdict": "pass", "fixes": []})
            if not director.only_unanswered(v):
                break
        faults = [str(f.get("what")) for f in v.get("fixes") or []]
        seen = [f"{f['who']}: {f['msg']}" for f in stage for t0, t1 in [re.findall(r"\(([\d.]+)–([\d.]+) s\)", f["msg"])[-1]] if float(t0) <= i + (8.5 if kind == "fault" else .5) <= float(t1)]
        unread, named = "no judge answered" in " ".join(faults), re.search(FAULTS[i], " ".join(faults), re.IGNORECASE) is not None
        ok = v.get("verdict") == "pass" and not seen if kind == "line" else v.get("verdict") != "pass" if kind == "no line" else bool(seen) or v.get("verdict") != "pass" and named      # stopped for another reason is not caught
        return {"scene": looks, "case": kind, "verdict": v.get("verdict"), "right": None if unread and not (kind == "fault" and seen) else ok, "machine": seen, "judge_named": named, "faults": faults, "intended": (v.get("answer") or {}).get("intended")}

    with ThreadPoolExecutor(6) as pool:
        got = list(pool.map(ask, [(i, k) for i in range(8) for k in ("line", "no line", "fault")]))
    Path(out).write_text(json.dumps(got, ensure_ascii=False, indent=1), encoding="utf-8")
    for g in got:
        print("ODD", {True: "right", False: "WRONG", None: "NOT READ"}[g["right"]], g["case"], "|", g["scene"], "|", g["verdict"], "|", "machine: " + "; ".join(g["machine"]) if g["case"] != "no line" else "", "|", "; ".join(g["faults"])[:900 if g["case"] == "fault" else 260], flush=True)
    print("ODD", {k: f"{sum(g['right'] is True for g in got if g['case'] == k)} of {sum(g['right'] is not None for g in got if g['case'] == k)}" for k in ("line", "no line", "fault")}, flush=True)
    print("ODD faults named by the machine", sum(bool(g["machine"]) for g in got if g["case"] == "fault"), "of 8, by the judge", sum(g["judge_named"] for g in got if g["case"] == "fault"), "of 8", flush=True)
    return sum(not g["right"] for g in got)


if __name__ == "__main__":
    raise SystemExit(draw(sys.argv[2]) if sys.argv[1] == "draw" else read(*sys.argv[2:4]))
