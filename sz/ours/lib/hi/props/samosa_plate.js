// props/samosa_plate.js (Cons & Coins, on the Segment Zero engine): a round steel plate with a heap of nine samosas (props/samosa.js), a small steel bowl of green chutney and two fried green chillies.
// 1.5x real size like the samosa. Frame: metres, Y up, origin = the middle of the plate's foot (it stands on a counter or a cart). No lettering.
//   build(ctx) → { group, grips, opens, set({ left: 0..9 }) }: how many samosas are left (the top ones go first)
// demo(ctx): ?m=props/samosa_plate.
import * as M from '../kit/mat.js';
import { V, part, loose } from './bazaar_bits.js';
import { build as samosa } from './samosa.js';
const { THREE } = M;
// [x, y, z, turn, tilt]: six in a ring on the plate, the bowl in the gap, three on top
const HEAP = [...Array.from({ length: 6 }, (_, i) => { const a = .75 + i * .92; return [Math.cos(a) * .12, .0145, Math.sin(a) * .12, a * 1.7, 0]; }), [-.05, .088, .02, .4, .14], [.024, .09, -.05, 2.3, -.12], [.012, .092, .058, 4.1, .1]];
export function build(ctx) {
  const group = new THREE.Group(); group.name = 'samosa plate'; const steel = new THREE.MeshStandardMaterial({ color: '#cfd5dc', metalness: .62, roughness: .34, envMapIntensity: 1.2 });
  part(group, new THREE.LatheGeometry([[0, 0], [.17, 0], [.2, .006], [.232, .03], [.24, .031], [.241, .035], [.232, .036], [.198, .014], [.168, .009], [0, .009]].map(p => new THREE.Vector2(...p)), 72), steel, .0032);
  const heap = HEAP.map(([x, y, z, turn, tilt], i) => { const s = samosa(ctx).group; s.name = `samosa ${i + 1}`; s.position.set(x, y, z); s.rotation.set(tilt, turn, tilt * .8); group.add(s); return s; });
  const bowl = new THREE.Group(); bowl.name = 'chutney bowl'; bowl.position.set(Math.cos(-.05) * .155, .0095, Math.sin(-.05) * .155); group.add(bowl);
  part(bowl, new THREE.LatheGeometry([[0, 0], [.026, 0], [.041, .012], [.047, .038], [.05, .04], [.05, .043], [.045, .043], [.039, .016], [.024, .006], [0, .006]].map(p => new THREE.Vector2(...p)), 48), steel, .0028);
  part(bowl, new THREE.CylinderGeometry(.0437, .041, .004, 40).translate(0, .033, 0), new THREE.MeshPhysicalMaterial({ color: '#4f9a34', roughness: .4, clearcoat: .6 }), 0);
  const green = new THREE.MeshPhysicalMaterial({ color: '#3f8f3a', roughness: .35, clearcoat: .5 });
  for (const [x, z, a] of [[.1, .165, .5], [.075, .19, .32]]) { const c = new THREE.CatmullRomCurve3([V(-.05, .026, 0), V(-.02, .021, .008), V(.02, .021, .004), V(.05, .03, -.008)]), g = new THREE.TubeGeometry(c, 24, .0085, 10), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = Math.floor(i / 11) / 24, q = c.getPoint(u), k = .25 + .75 * Math.sin(Math.PI * Math.min(1, .16 + u * .84)); p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); } g.computeVertexNormals();
    part(group, g.rotateY(a).translate(x, 0, z), green, .0022); }
  const K = { group, grips: [], opens: [], set(p = {}) { if (p.left != null) heap.forEach((s, i) => { s.visible = i < +p.left; }); return K; } }; return K;
}
export const demo = ctx => loose(ctx, build);
