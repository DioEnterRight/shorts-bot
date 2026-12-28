"""An old kit model on our stage, so that the new one can be laid beside it (pipeline/judge_quality.py better).

  python sz/ours/tools/old_model.py mailbox_red=1.4 made/toaster=0.2     name=height in metres; writes throwaway pages props/zz_old_<name>.js (never committed) and prints the lines for sheets.sh
  bash sz/ours/ci/sheets.sh redo "<line>" ["<line>" ...]                 pictures: sz/ws/qc/sheets/old_<name>/t0.00.jpg and t1.00.jpg; then delete the pages: old_model.py clean

blend/, city/, graveyard/, pirate/ ... are GLB files of the kit; made/ are lists of three to five plain shapes (data/made_models, drawn as the kit's Model.tsx does).
workshop, bank, pier and the grocery are code of the kit: no page for them; lay a picture from an old film beside the new one.
"""
from __future__ import annotations

import base64
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
KIT = ROOT / ".claude/skills/animated-shorts-kit/code/public/models"
PROPS = ROOT / "sz/ours/lib/en/props"
MADE = ROOT / "data/made_models"
PAGE = """// throwaway page (sz/ours/tools/old_model.py): an old kit model on our stage, as high as in life
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
const DATA = @DATA@;
const GLB = d => new Promise((ok, no) => new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(Uint8Array.from(atob(d), c => c.charCodeAt(0)).buffer, '', g => ok(g.scene), no));
const GEO = { box: () => new THREE.BoxGeometry(1, 1, 1), cyl: () => new THREE.CylinderGeometry(.5, .5, 1, 28), cone: () => new THREE.ConeGeometry(.5, 1, 28), sphere: () => new THREE.SphereGeometry(.5, 28, 18),
  capsule: () => new THREE.CapsuleGeometry(.25, .5, 8, 20).scale(2, 1, 2), torus: () => new THREE.TorusGeometry(.4, .1, 14, 36).rotateX(Math.PI / 2).scale(1, 5, 1),
  wedge: () => { const v = [[-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5], [-.5, -.5, .5], [-.5, .5, -.5], [.5, .5, -.5]], f = [0, 1, 2, 0, 2, 3, 0, 4, 5, 0, 5, 1, 3, 2, 5, 3, 5, 4, 0, 3, 4, 1, 5, 2], g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => v[i]), 3)); g.computeVertexNormals(); return g; } };
const SHAPES = d => { const g = new THREE.Group(), R = Math.PI / 180; for (const s of d) { const m = new THREE.Mesh(GEO[s.s](), new THREE.MeshStandardMaterial({ color: s.color, roughness: s.rough ?? .6, metalness: s.metal ?? 0 }));
  m.position.set(...s.at); m.scale.set(...s.size); m.rotation.set(...(s.rot ?? [0, 0, 0]).map(a => a * R)); g.add(m); } return g; };
export async function build(ctx, { parent = null } = {}) {
  const m = typeof DATA === 'string' ? await GLB(DATA) : SHAPES(DATA), group = new THREE.Group(); group.name = '@ID@'; group.add(m);
  let x = new THREE.Box3().setFromObject(m); m.scale.multiplyScalar(@H@ / x.getSize(new THREE.Vector3()).y); m.updateMatrixWorld(true);
  x = new THREE.Box3().setFromObject(m); const c = x.getCenter(new THREE.Vector3()); m.position.x -= c.x; m.position.z -= c.z; m.position.y -= x.min.y;
  m.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); if (parent) parent.add(group); group.updateMatrixWorld(true);
  return { group, set() {}, size: new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3()) }; }
export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }), S = K.size, r = Math.max(S.y * .62, Math.hypot(S.x, S.z) * .95), y = S.y * .5;
  const v = (a, h, k) => ({ pos: [Math.sin(a) * r * k * 2.6, y + r * h, Math.cos(a) * r * k * 2.6], look: [0, y * .95, 0], fov: 34 });
  return stage(ctx, K, { kind: 'floor', views: [v(.65, .9, 1), v(-.5, .6, .62)] }); }
"""


def find(name: str) -> Path:
    """made/toaster, mailbox_red or fence_barbed (then its first colour) -> the file."""
    sub, _, n = name.rpartition("/")
    if sub == "made" and (MADE / f"{n}.json").exists():
        return MADE / f"{n}.json"
    got = [p for pat in (f"{n}.glb", f"{n}__*.glb") for p in sorted(KIT.rglob(pat)) if not sub or sub in p.relative_to(KIT).as_posix()]
    if not got:
        raise SystemExit(f"no old model {name} under {KIT}")
    return got[0]


def page(name: str, height: float) -> tuple[str, str]:
    f = find(name)
    who = "zz_old_" + re.sub(r"[^a-z0-9]+", "_", f.stem.lower())
    data = json.dumps(json.loads(f.read_text(encoding="utf-8"))["shapes"]) if f.suffix == ".json" else f"'{base64.b64encode(f.read_bytes()).decode()}'"
    return who, PAGE.replace("@DATA@", data).replace("@ID@", who).replace("@H@", str(float(height)))


def main(argv: list[str]) -> int:
    if argv == ["clean"]:
        gone = list(PROPS.glob("zz_old_*.js"))
        for p in gone:
            p.unlink()
        print(f"{len(gone)} throwaway pages removed")
        return 0
    if not argv or any("=" not in a for a in argv):
        print(__doc__)
        return 2
    for a in argv:
        who, text = page(*a.split("=", 1))
        (PROPS / f"{who}.js").write_text(text, encoding="utf-8", newline="\n")
        print(f'"{who[3:]} props/{who} 0,1 .5"')
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
