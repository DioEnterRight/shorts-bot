// props/laundry_tag.js (Cons & Coins, on the Segment Zero engine): the pink cloth tag of a laundry with the figure 7, held by a small steel safety pin. 1.5x real size. The 7 is part of the story, there is no other sign on it.
// Frame: metres, Y up, origin = the pin (where it is fastened), the tag hangs down under it, its face toward +Z.
//   build(ctx) → { group, grips, opens, set({ swing: radians }) } · onCuff(puppet, side, tag, toCam, o): puts it on the back of a cuff of a figure that is already drawn, facing the camera, just in front of the drawn sleeve · demo(ctx): ?m=props/laundry_tag
import * as M from '../kit/mat.js';
import { loose } from './bazaar_bits.js';
const { THREE } = M;
export function build(ctx) {
  const group = new THREE.Group(), tag = new THREE.Group(); group.name = 'laundry tag'; group.add(tag); const add = (to, g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const w = .05, h = .058, s = new THREE.Shape(); s.moveTo(-w / 2, -h); s.lineTo(w / 2, -h); s.lineTo(w / 2, -.012); s.lineTo(w * .28, 0); s.lineTo(-w * .28, 0); s.lineTo(-w / 2, -.012); s.closePath(); const hole = new THREE.Path(); hole.absarc(0, -.008, .0032, 0, 7, true); s.holes.push(hole);
  const cloth = new THREE.ExtrudeGeometry(s, { depth: .0016, bevelEnabled: true, bevelThickness: .0005, bevelSize: .0005, bevelSegments: 2, steps: 1 }).translate(0, .004, 0), ink = new THREE.ShapeGeometry(s, 24).scale(1.09, 1.075, 1).translate(0, .006, -.0012);
  add(tag, cloth, M.matte('#f4689a', .85)); const back = add(tag, ink, new THREE.MeshBasicMaterial({ color: '#1d1722', side: THREE.DoubleSide })); back.castShadow = false;
  const dark = M.matte('#3a1226', .8), bar = (x0, y0, x1, y1, t) => { const d = Math.hypot(x1 - x0, y1 - y0), o = add(tag, new THREE.CapsuleGeometry(t, d, 4, 10), dark); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, .0024); o.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2; o.scale.z = .35; };
  bar(-.0115, -.02, .0115, -.02, .0033); bar(.0115, -.02, -.0025, -.046, .0033);   // the 7
  const steel = new THREE.MeshStandardMaterial({ color: '#cfd5dc', roughness: .3, metalness: .8 }), pin = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-.012, .002, .003], [-.004, .0035, .0045], [.01, .003, .0035], [.0135, .0005, .003], [.01, -.002, .003], [-.004, -.0025, .0045], [-.012, -.001, .003]].map(p => new THREE.Vector3(...p))), 60, .0009, 8); add(group, pin, steel); const cap = add(group, new THREE.SphereGeometry(.0032, 14, 10), steel); cap.position.set(-.0125, .0005, .003); cap.scale.set(1.2, 1, .7);
  const K = { group, grips: [], opens: [], set({ swing = 0 } = {}) { tag.rotation.z = swing; return K; } }; return K;
}
export function onCuff(puppet, side, tag, cam, { out = .085, along = .012, size = 1.35 } = {}) {
  const J = puppet.J, w = (J[`hw${side}`] || J[`ha${side}`]).clone().addScaledVector(J[`hd${side}`], -along), n = new THREE.Vector3(cam[0], cam[1], cam[2]).sub(w).normalize(); tag.group.position.copy(w).addScaledVector(n, out); tag.group.scale.setScalar(size); tag.group.rotation.set(0, Math.atan2(n.x, n.z), 0); tag.group.updateMatrixWorld(true); return tag;
}
export const demo = ctx => loose(ctx, build, { high: .1 });
