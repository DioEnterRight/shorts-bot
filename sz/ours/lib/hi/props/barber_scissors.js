// props/barber_scissors.js (Cons & Coins, on the Segment Zero engine): a pair of barber's scissors: two slim steel blades a little open, a brass screw, arched shanks, two finger rings with a
// red lining, the small finger rest behind one ring. 1.5x real size (SZ rule for held things). No lettering, no brand.
// Frame: metres, Y up, origin = the grip: the middle of the two shanks, the scissors along Z (blades toward +Z, the holder's way). The fist closes round both shanks; the rings show behind it,
// the blades in front. They stand on the flat of the blades and the back of the rings, so the shanks arch 4 cm over the table: room for the fingers.
//   build(ctx) → { group, grips, opens, set({ open: 0..1 }) }: 0 = closed, 0.1 = as built, 1 = wide open (both halves turn about the screw)
// demo(ctx): ?m=props/barber_scissors.
import * as M from '../kit/mat.js';
import { V, part, sheet } from './bazaar_bits.js';
const { THREE } = M, PIV = .078, LOW = -.034;
export function build() {
  const group = new THREE.Group(); group.name = 'scissors';
  // brushed steel: fine scratches along the blade, wear on the edge
  const brushed = M.bake(256, (u, v) => { const n = M.pn(u, v, 40, 3) * .5 + M.pn(u, v, 6, 8) * .5, k = .8 + .16 * n; return [k, k * 1.01, k * 1.04, n, .34 + .22 * n]; }, { strength: .5, rough: true, rep: [6, 6] });
  const steel = new THREE.MeshStandardMaterial({ ...brushed, metalness: .6, roughness: 1, envMapIntensity: 1.2 }), dark = new THREE.MeshStandardMaterial({ color: '#8b93a0', metalness: .55, roughness: .5 });
  const lining = new THREE.MeshPhysicalMaterial({ color: '#d2352f', roughness: .45, clearcoat: .4, clearcoatRoughness: .3 }), brass = new THREE.MeshStandardMaterial({ color: '#e0ae48', metalness: .6, roughness: .38 });
  const handle = new THREE.Group(); handle.name = 'handle'; const body = new THREE.Group(); body.name = 'scissors blades'; group.add(handle, body);
  for (const g of [handle, body]) g.position.set(.0165, -.021, 0);   // the handle lies 1.6 cm behind the middle of the palm (+X, away from the viewer), so the closed fist covers it
  const halves = [];
  for (const sg of [-1, 1]) {   // one half: the ring and shank on this side, the blade on the other
    const hb = new THREE.Group(), hh = new THREE.Group(); for (const g of [hb, hh]) g.position.set(0, 0, PIV); hb.name = `blade ${sg > 0 ? 'L' : 'R'}`; hh.name = `shank ${sg > 0 ? 'L' : 'R'}`; body.add(hb); handle.add(hh); halves.push([hb, hh, sg]);
    const y = LOW + sg * .0026, s = new THREE.Shape(); s.moveTo(sg * .011, -.02); s.lineTo(-sg * .001, -.024); s.lineTo(-sg * .016, -.004); s.quadraticCurveTo(-sg * .024, .07, -sg * .004, .214); s.quadraticCurveTo(sg * .0015, .22, sg * .0035, .21); s.quadraticCurveTo(sg * .009, .08, sg * .0125, .01); s.closePath();
    part(hb, new THREE.ExtrudeGeometry(s, { depth: .0034, bevelEnabled: true, bevelThickness: .0009, bevelSize: .0009, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, y + .0017, 0), steel, .0026);
    // the shank arches from the screw to the ring
    const C = new THREE.CatmullRomCurve3([[sg * .006, LOW + .002, -.018], [sg * .0085, -.018, -.038], [sg * .0105, -.002, -.062], [sg * .0115, .0005, -.085], [sg * .015, -.002, -.118], [sg * .021, -.006, -.136]].map(p => V(...p)));
    part(hh, new THREE.TubeGeometry(C, 28, .0062, 10), steel, .0026);
    const ring = (r, t) => new THREE.TorusGeometry(r, t, 10, 36).scale(.86, 1.12, 1).rotateX(Math.PI / 2 - .36).translate(sg * .03, -.0185, -.166); const hr = new THREE.Group(); hr.name = `ring ${sg > 0 ? 'L' : 'R'}`; hr.position.set(0, 0, PIV); body.add(hr); halves.push([hr, hr, sg]); part(hr, ring(.031, .0062), steel, .0026); part(hr, ring(.0262, .0042), lining, 0);
    if (sg > 0) part(hr, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.036, -.03, -.2), V(.045, -.0285, -.215), V(.05, -.026, -.232)]), 10, .004, 8), steel, .0024);   // the finger rest
  }
  part(body, new THREE.CylinderGeometry(.0088, .0096, .0052, 24).translate(0, LOW + .0072, PIV), brass, .0022).name = 'screw'; part(body, new THREE.BoxGeometry(.013, .0014, .0022).rotateY(.6).translate(0, LOW + .0102, PIV), dark, 0);
  const set = (p = {}) => { if (p.open != null) { const a = .32 * Math.max(0, Math.min(1, +p.open)); for (const [hb, hh, sg] of halves) hb.rotation.y = hh.rotation.y = -sg * a; } return K; };
  handle.userData.hold = { kind: 'shaft', axis: [0, 0, 1] };
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], fixed: { handle: 'the two shanks: each turns with its blade' }, opens: ['L', 'R'].map(n => ({ name: `blade ${n}`, part: `blade ${n}`, kind: 'turn', at: 'end', axis: [0, n === 'L' ? -1 : 1, 0], min: 15, motion: 'turns about the screw', limits: { deg: [0, Math.round(.32 * 1800 / Math.PI) / 10] }, seal: [`blade ${n === 'L' ? 'R' : 'L'}`, 'screw', 'shank L', 'shank R', 'ring L', 'ring R'], source: 'A', set: k => set({ open: k }) })), set };
  return set({ open: .1 });
}
export const demo = ctx => sheet(ctx, build, { high: 1.1, roll: Math.PI / 2, who: 'barber', look: -.01, turn: Math.PI / 2, at: [.4, .95, .24] });
