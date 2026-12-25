// props/chalk_stick.js (Cons & Coins, on the Segment Zero engine): one stick of white chalk, worn slanted at its end (the one that hangs on props/shop_slate.js). 1.3x real size.
// Frame: metres, Y up, origin = its middle, the stick upright, the worn end down. build(ctx) → { group, grips, opens, set }. demo(ctx): ?m=props/chalk_stick.
import * as M from '../kit/mat.js';
import { part, loose } from './bazaar_bits.js';
const { THREE } = M;
export function chalkGeo(h = .052) { const g = new THREE.CylinderGeometry(.0068, .0074, h, 18, 8), p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < -h / 2 + .001) p.setY(i, -h / 2 + .0035 + p.getX(i) * .55); g.computeVertexNormals(); return g; }
export function build() { const group = new THREE.Group(); group.name = 'chalk'; part(group, chalkGeo(.09), M.matte('#fffdf4', .95), .0018); const K = { group, grips: [], opens: [], set() { return K; } }; return K; }
export const demo = ctx => loose(ctx, build);
