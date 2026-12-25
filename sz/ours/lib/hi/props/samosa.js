// props/samosa.js (Cons & Coins, on the Segment Zero engine): one hot samosa, a spare model of its own: a fat three-cornered pyramid of golden crust with blisters and a pinched seam. 1.5x real size
// (SZ rule for held things). Frame: metres, Y up, origin = the middle of its foot. The tongs (samosa_tongs.js) and the plate (samosa_plate.js) carry this same model. No lettering.
//   build(ctx, { seam: true }) → { group, grips, opens, set }
// demo(ctx): ?m=props/samosa.
import * as M from '../kit/mat.js';
import { V, part, loose } from './bazaar_bits.js';
const { THREE } = M;
// the samosa: rounded-triangle rings from the foot to the tip, plump in the middle; blisters by seeded noise
export function samosaGeo() {
  const N = 72, K = 30, pos = [], col = [], idx = [], H = .105, gold = M.rgb('#bd7a30'), pale = M.rgb('#dcab62'), brown = M.rgb('#743812');
  for (let j = 0; j <= K; j++) { const v = j / K, y = H * v, plump = Math.pow(1 - Math.pow(v, 1.35), .86) * (.84 + .16 * Math.min(1, v / .1)) + .05;
    for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, c3 = Math.cos(3 * a), n = M.pn(i / N, v, 9, 4), b = M.pn(i / N, v, 22, 9);
      const r = .06 * plump * (1 + .17 * c3 * (1 - .55 * v)) + (.0055 * (n - .5) + .0045 * Math.max(0, b - .56) / .2) * (1 - v ** 5); pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      const edge = Math.max(0, c3) ** 4 * .55 + (v < .06 ? .5 : 0) + (v > .9 ? .35 : 0) + 1.5 * Math.max(0, b - .54), base = M.mixc(gold, pale, n), c = new THREE.Color().setRGB(...M.mixc(base, brown, Math.min(.9, edge)), THREE.SRGBColorSpace); col.push(c.r, c.g, c.b); } }
  for (let j = 0; j < K; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const foot = pos.length / 3; pos.push(0, 0, 0); col.push(.4, .16, .03); for (let i = 0; i < N; i++) idx.push(foot, i, i + 1); const tip = foot + 1; pos.push(0, H + .002, 0); col.push(.6, .3, .06); for (let i = 0; i < N; i++) { const e = K * (N + 1); idx.push(tip, e + i + 1, e + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const crustM = () => M.memo('samosacrust', () => new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .55, clearcoat: .35, clearcoatRoughness: .45, envMapIntensity: .9 }));   // a thin shine of oil
export function build() {
  const group = new THREE.Group(); group.name = 'samosa'; part(group, samosaGeo(), crustM(), .0034);
  // the pinched seam: a rolled edge from the foot to the tip, on the flat side between two corners
  const seam = new THREE.CatmullRomCurve3(Array.from({ length: 9 }, (_, i) => { const v = i / 8, a = Math.PI, r = .06 * (Math.pow(1 - Math.pow(v * .96, 1.35), .86) * (.84 + .16 * Math.min(1, v / .1)) + .035) * (1 - .17 * (1 - .55 * v)) + .002; return V(Math.cos(a) * r, .105 * v * .96 + .003, .004 * Math.sin(v * 9)); }));
  part(group, new THREE.TubeGeometry(seam, 40, .0036, 7), M.matte('#c97a26', .6), 0);
  const K = { group, grips: [], opens: [], set() { return K; } }; return K;
}
export const demo = ctx => loose(ctx, build);
