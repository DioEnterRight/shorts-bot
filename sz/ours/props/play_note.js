// props/play_note.js (Cons & Coins, on the Segment Zero engine): one note of plain play money, a spare model of its own, lying with a soft wave and the crease of its fold (the same paper as props/note_fold.js):
// a frame, waves and two empty ovals; no number, no picture, no lettering, no real design. 1.5x real size. Frame: metres, Y up, origin = the middle of its foot, the long side along X.
//   build(ctx, { colour: 0 | 1 | 2 }) → { group, grips, opens, set }. demo(ctx): ?m=props/play_note.
import * as M from '../kit/mat.js';
import { loose } from './bazaar_bits.js';
import { paper } from './note_fold.js';
const { THREE } = M, LEN = .25, W = .122;
export function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'play note'; const wave = (x, z) => .004 + .013 * Math.abs(x) / (LEN / 2) + .004 * Math.sin(x * 34 + z * 9) * Math.abs(x) / LEN;   // the crease lies lowest, the ends lift
  const sheet = (a, b, dy) => { const g = new THREE.PlaneGeometry(a, b, 40, 8).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, wave(x, z) + dy); uv.setXY(i, z / b + .5, x / a + .5); } g.computeVertexNormals(); return g; };
  const m = new THREE.Mesh(sheet(LEN, W, 0), paper(o.colour ?? 1)); m.castShadow = m.receiveShadow = true; group.add(m);
  group.add(new THREE.Mesh(sheet(LEN + .006, W + .006, -.0014), new THREE.MeshBasicMaterial({ color: '#1d1722', side: THREE.DoubleSide })));
  const K = { group, grips: [], opens: [], set() { return K; } }; return K;
}
export const demo = ctx => loose(ctx, build, { high: .8 });
