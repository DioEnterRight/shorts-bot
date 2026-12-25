// props/juice_glass.js (Cons & Coins, on the Segment Zero engine): a tall ribbed tea-stall glass of orange juice with a green straw. 1.4x real size (SZ rule for held things). No lettering, no brand.
// Frame: metres, Y up, origin = the grip, the middle of the glass (.082 over its foot). The fist closes round the upright glass.
//   build(ctx, { full: .8 }) → { group, grips, opens, foot, set({ full: 0..1 }) } · demo(ctx): ?m=props/juice_glass
import * as M from '../kit/mat.js';
import { loose } from './bazaar_bits.js';
const { THREE } = M, H = .165, R0 = .03, R1 = .038, FOOT = -.082;
const at = u => R0 + (R1 - R0) * u;
export function build(ctx, { full = .8 } = {}) {
  const group = new THREE.Group(), handle = new THREE.Group(); group.name = 'juice glass'; handle.name = 'handle'; handle.userData.hold = { kind: 'shaft', axis: [0, 1, 0] }; group.add(handle);
  const lathe = (P, n = 40) => new THREE.LatheGeometry(P.map(([r, y]) => new THREE.Vector2(r, FOOT + y)), n), add = (to, g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; to.add(o); return o; };
  const wall = new THREE.MeshStandardMaterial({ color: '#dff1f2', roughness: .12, metalness: 0, transparent: true, opacity: .34, side: THREE.DoubleSide, envMapIntensity: 1.4, depthWrite: false });
  const shell = lathe([[0, .001], [R0 * .96, .001], [R0, .006], [at(.3), H * .3], [at(.7), H * .7], [R1, H], [R1 - .003, H], [at(.5) - .003, H * .5], [R0 - .003, .014], [0, .014]], 48), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) - FOOT; if (y > .02 && y < H * .72) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + .018 * Math.cos(a * 12); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } shell.computeVertexNormals();
  add(handle, shell, wall, true).renderOrder = 3; add(group, new THREE.TorusGeometry(R1 - .0015, .0022, 10, 48).rotateX(Math.PI / 2).translate(0, FOOT + H, 0), new THREE.MeshStandardMaterial({ color: '#f4ffff', roughness: .15 }));
  const juice = add(group, new THREE.CylinderGeometry(1, 1, 1, 36), new THREE.MeshStandardMaterial({ color: '#f39a1f', roughness: .45, emissive: '#5a2a00', emissiveIntensity: .35 })), foam = add(group, new THREE.CylinderGeometry(1, 1, .006, 36), new THREE.MeshStandardMaterial({ color: '#ffd37a', roughness: .8 }));
  const straw = add(group, new THREE.CylinderGeometry(.0042, .0042, .2, 14), new THREE.MeshStandardMaterial({ color: '#2fa35c', roughness: .5 })); straw.position.set(.009, FOOT + .122, 0); straw.rotation.z = -.16;
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [], foot: FOOT,
    set({ full: f = full } = {}) { const h = Math.max(.002, (H - .03) * Math.min(1, f)), r = at((.015 + h / 2) / H) - .0045; juice.scale.set(r, h, r); juice.position.y = FOOT + .015 + h / 2; foam.scale.set(at((.015 + h) / H) - .0045, 1, at((.015 + h) / H) - .0045); foam.position.y = FOOT + .015 + h; juice.visible = foam.visible = f > .01; return K; } };
  return K.set();
}
export const demo = ctx => loose(ctx, build);
