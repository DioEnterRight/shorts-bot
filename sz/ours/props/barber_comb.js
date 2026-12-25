// props/barber_comb.js (Cons & Coins, on the Segment Zero engine): the barber's cream comb, a spare model of its own (the one in the pocket of cast/in_barber.js is drawn): a rounded back, coarse teeth on one
// half, fine teeth on the other. 1.5x real size (SZ rule for held things). Frame: metres, Y up, origin = the middle of the back, the comb along Z, teeth down. No lettering.
//   build(ctx) → { group, grips, opens, set }. demo(ctx): ?m=props/barber_comb.
import * as M from '../kit/mat.js';
import { part, loose } from './bazaar_bits.js';
const { THREE } = M, L = .27;
export function build() {
  const group = new THREE.Group(); group.name = 'comb'; const horn = new THREE.MeshPhysicalMaterial({ color: '#f4dfae', roughness: .38, clearcoat: .5, clearcoatRoughness: .25 }), s = new THREE.Shape(), x0 = -L / 2, x1 = L / 2, low = -.052, root = -.014;
  s.moveTo(x0, low + .004); s.lineTo(x0, -.004); s.quadraticCurveTo(x0, .012, x0 + .02, .013); s.lineTo(x1 - .02, .013); s.quadraticCurveTo(x1, .012, x1, -.004); s.lineTo(x1, low + .004); s.quadraticCurveTo(x1, low, x1 - .006, low); s.lineTo(x1 - .012, root);
  let x = x1 - .012; const tooth = (w, gap) => { x -= gap; s.lineTo(x, root); s.lineTo(x - w * .22, low); s.lineTo(x - w * .78, low); x -= w; s.lineTo(x, root); };
  while (x > .006) tooth(.0042, .0034); while (x > x0 + .022) tooth(.0066, .0056); s.lineTo(x0 + .012, root); s.lineTo(x0 + .006, low); s.quadraticCurveTo(x0, low, x0, low + .004);
  const g = new THREE.ExtrudeGeometry(s, { depth: .0066, bevelEnabled: true, bevelThickness: .0011, bevelSize: .0009, bevelOffset: -.0009, bevelSegments: 2 }).translate(0, 0, -.0033).rotateY(-Math.PI / 2);
  const handle = new THREE.Group(); handle.name = 'handle'; group.add(handle); part(handle, g, horn, .0017);
  handle.userData.hold = { kind: 'shaft', axis: [0, 0, 1] };
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], fixed: { handle: 'the comb is one piece' }, opens: [], set() { return K; } }; return K;
}
export const demo = ctx => loose(ctx, build);
