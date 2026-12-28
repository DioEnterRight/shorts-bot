// props/samosa_tongs.js (Cons & Coins, on the Segment Zero engine): a sweet seller's long steel tongs (chimta) with a hot samosa between the tips. 1.5x real size (SZ rule for held things).
// Two flat springy arms joined by a bend at the back; the samosa is a fat three-cornered pyramid of golden crust with blisters and a pinched seam. No lettering.
// Frame: metres, Y up, origin = the grip on the two arms, the tongs along Z (samosa toward +Z, the holder's way), rising 13 degrees to the front. Set down, they rest on the samosa's foot and the back bend.
//   build(ctx, { samosa: true }) → { group, grips, opens, set({ samosa: true | false }) }; the empty tongs are props/steel_tongs.js, the samosa is props/samosa.js
// demo(ctx): ?m=props/samosa_tongs.
import * as M from '../kit/mat.js';
import { part, strip, sheet } from './bazaar_bits.js';
import { build as samosa } from './samosa.js';
const { THREE } = M, TAN = Math.tan(13 * Math.PI / 180), FOOT = -.041, SZ = .272;
export function build(ctx, o = {}) {
  const group = new THREE.Group(); group.name = 'tongs';
  const wear = M.bake(256, (u, v) => { const n = M.pn(u, v, 34, 3) * .4 + M.pn(u, v, 5, 8) * .6, k = .84 + .14 * n; return [k, k, k * 1.03, n, .36 + .3 * n]; }, { strength: .6, rough: true });
  const steel = new THREE.MeshStandardMaterial({ map: wear.map, metalness: .6, roughness: .38, envMapIntensity: 1.7, color: '#ffffff' });
  const handle = new THREE.Group(); handle.name = 'handle'; const body = new THREE.Group(); body.name = 'tongs tips'; group.add(handle, body);
  for (const g of [handle, body]) g.position.set(.0215, -.014, 0);   // the handle lies 2.1 cm behind the middle of the palm (+X, away from the viewer), so the closed fist covers it
  // an arm: x (half the gap) along z, in the plane that rises to the front
  const gap = z => z < -.09 ? .0142 * Math.sqrt(Math.max(0, (z + .115) / .025)) : z < .03 ? .0142 + .002 * Math.sin((z + .09) / .12 * Math.PI) : .0142 + (.0165 - .0142) * Math.min(1, (z - .03) / .23) + .006 * Math.sin(Math.min(1, (z - .03) / .23) * Math.PI);
  const pt = (z, sg) => [sg * gap(z), z * TAN, z], W = Math.cos(13 * Math.PI / 180), up = [0, W, -Math.sin(13 * Math.PI / 180)];
  const run = (z0, z1, sg, n) => Array.from({ length: n + 1 }, (_, i) => pt(z0 + (z1 - z0) * i / n, sg));
  part(handle, strip([...run(-.115, .07, -1, 26).reverse(), ...run(-.115, .07, 1, 26).slice(1)], .017, .0042, up), steel, .0026);
  const tips = new THREE.Group(); body.add(tips);
  for (const sg of [-1, 1]) { part(tips, strip(run(.07, .265, sg, 24), u => .017 - .004 * u, .0042, up), steel, .0026);
    const [x, y, z] = pt(.27, sg); part(tips, new THREE.SphereGeometry(.0125, 18, 12).scale(.34, .8, 1.15).translate(x + sg * .001, y - .003, z), steel, .0024); }
  const food = o.samosa === false ? null : samosa().group; if (food) { food.position.set(0, FOOT, SZ); food.rotation.y = .5; body.add(food); }
  handle.userData.hold = { kind: 'shaft', axis: [0, 0, 1] };
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], fixed: { handle: 'the two arms, one springy strip of steel' }, opens: [], set(p = {}) { if (p.samosa != null && food) food.visible = !!p.samosa; return K; } };
  return K;
}
export const demo = ctx => sheet(ctx, build, { high: .45, who: 'halwai', look: .02, turn: Math.PI / 2, at: [.44, .8, .26] });
