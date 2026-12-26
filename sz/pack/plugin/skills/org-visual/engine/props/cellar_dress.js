// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/cellar_dress.js: CELLAR AND STORE DRESSING of the fort cluster: a few big readable things, not noise. Each function returns { group }; origin on the floor (y = 0) at the centre.
// barrel(ctx): oak barrel 0.62 x 0.86 m with four iron hoops · crate(ctx, s = .7): plank crate s x 0.78 s x s · sack(ctx): canvas sack tied with rope · wallRing(ctx): wrought ring in a wall (faces +Z)
// cobweb(ctx, size = .7): cobweb in a corner (transparent card) · placeAll(ctx, group): dresses the fort tunnel (stores by the stairs, rings in the left wall, cobwebs in the corners by the door; tunnel axes of sets/fort_layout.js TUN).
// Light: any state. Demo: ?m=props/cellar_dress (4 views in the fort tunnel, see demo below).
// Example: const b = barrel(ctx); b.group.position.set(1.2, 0, 15); group.add(b.group);
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import { PAL, TUN } from '../sets/fort_layout.js';

const PI = Math.PI;
const clean = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(clean), false);
const M = (g, m) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; };
let _m = null;
function mats() {
  if (_m) return _m; const P = PAL, rnd = util.rng(31);
  // planks: grain along the length, joints between the planks, darker ends
  const planks = (n, base, dark) => util.canvasTex(512, 512, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { const x = i * w / n; g.fillStyle = `rgba(${rnd() > .5 ? '255,236,200' : '40,24,10'},${.05 + rnd() * .09})`; g.fillRect(x, 0, w / n, h);
      for (let k = 0; k < 26; k++) { g.strokeStyle = `rgba(52,32,16,${.06 + rnd() * .12})`; g.lineWidth = 1 + rnd() * 2; const xx = x + rnd() * w / n; g.beginPath(); g.moveTo(xx, 0); g.bezierCurveTo(xx + (rnd() - .5) * 14, h * .3, xx + (rnd() - .5) * 14, h * .7, xx + (rnd() - .5) * 8, h); g.stroke(); }
      g.fillStyle = dark; g.fillRect(x - 2, 0, 4, h); } }, { repeat: true });
  _m = { stave: new THREE.MeshStandardMaterial({ map: planks(14, P.wood, P.woodDark), roughness: .82, side: THREE.DoubleSide, shadowSide: THREE.DoubleSide }), plank: new THREE.MeshStandardMaterial({ map: planks(5, P.woodLight, P.woodDark), roughness: .86 }),
    endGrain: new THREE.MeshStandardMaterial({ color: P.woodDark, roughness: .9 }), hoop: new THREE.MeshStandardMaterial({ color: '#2a2c33', roughness: .55, metalness: .5 }),
    sack: new THREE.MeshStandardMaterial({ color: '#b9a888', roughness: .97 }), rope: new THREE.MeshStandardMaterial({ color: '#8f7a56', roughness: .95 }) };
  return _m;
}
export function barrel(ctx) {
  const m = mats(), G = new THREE.Group(), H = .86, pr = [], N = 14; for (let i = 0; i <= N; i++) { const v = i / N, y = v * H; pr.push(new THREE.Vector2(.25 + .06 * Math.sin(v * PI), y)); }
  G.add(M(new THREE.LatheGeometry(pr, 28), m.stave));
  G.add(M(merge([new THREE.CylinderGeometry(.245, .245, .02, 28).translate(0, H - .035, 0), new THREE.CylinderGeometry(.245, .245, .02, 28).translate(0, .035, 0)]), m.endGrain));
  const hoops = [.07, .30, .56, .79].map(y => { const r = .25 + .06 * Math.sin(y / H * PI) + .004; return new THREE.CylinderGeometry(r, r, .05, 28, 1, true).translate(0, y, 0); });
  const hm = m.hoop.clone(); hm.side = THREE.DoubleSide; G.add(M(merge(hoops), hm)); return { group: G };
}
export function crate(ctx, s = .7) {
  const m = mats(), G = new THREE.Group(), t = .04, parts = [];
  G.add(M(new RoundedBoxGeometry(s - t, s * .78 - t, s - t, 2, .01).translate(0, s * .39, 0), m.plank));
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) parts.push(new RoundedBoxGeometry(.07, s * .78, .07, 2, .008).translate(sx * (s / 2 - .03), s * .39, zParam * (s / 2 - .03)));
  for (const y of [.04, s * .78 - .04]) for (const zParam of [-1, 1]) { parts.push(new RoundedBoxGeometry(s, .07, .05, 2, .008).translate(0, y, zParam * (s / 2 - .012))); parts.push(new RoundedBoxGeometry(.05, .07, s, 2, .008).translate(zParam * (s / 2 - .012), y, 0)); }
  G.add(M(merge(parts), m.endGrain)); return { group: G };
}
export function sack(ctx) {
  const m = mats(), G = new THREE.Group(), g = new THREE.SphereGeometry(.3, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .10 * util.fbm(x * 5 + 3, z * 5 + y * 3, 2); p.setXYZ(i, x * k * 1.05, Math.max(-.2, y * .95 + (y > 0 ? y * .5 : 0)) + .2, z * k * .85); }
  g.computeVertexNormals(); G.add(M(g, m.sack)); G.add(M(new THREE.TorusGeometry(.085, .016, 8, 18).rotateX(PI / 2).translate(0, .56, 0), m.rope)); return { group: G };
}
export function wallRing(ctx) {
  const m = mats(), G = new THREE.Group(); G.add(M(merge([new RoundedBoxGeometry(.09, .09, .02, 2, .006).translate(0, 0, .01), new THREE.TorusGeometry(.028, .01, 8, 14).rotateY(PI / 2).translate(0, 0, .035), new THREE.TorusGeometry(.07, .013, 8, 22).rotateX(.25).translate(0, -.07, .05)]), m.hoop)); return { group: G };
}
export function cobweb(ctx, size = .7) {
  const tex = util.canvasTex(256, 256, (g, w, h) => { g.strokeStyle = 'rgba(235,235,240,.55)'; g.lineWidth = 1.4; const N = 7;
    for (let i = 0; i <= N; i++) { const a = i / N * PI / 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * w, Math.sin(a) * h); g.stroke(); }
    for (let r = 36; r < w; r += 34) { g.beginPath(); for (let i = 0; i <= N; i++) { const a = i / N * PI / 2, rr = r * (1 - .06 * (i % 2)); const x = Math.cos(a) * rr, y = Math.sin(a) * rr; i ? g.quadraticCurveTo(Math.cos(a - PI / 4 / N) * rr * .93, Math.sin(a - PI / 4 / N) * rr * .93, x, y) : g.moveTo(x, y); } g.stroke(); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), ctx.keepAlpha(new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide, depthWrite: false, opacity: .5 }))); m.renderOrder = 3; return { group: m };
}
// placement in the tunnel: stores by the stairs (right), two rings in the left wall, cobwebs in the corners by the door
export function placeAll(ctx, G) {
  const T = TUN, add = (o, x, y, z, ry = 0) => { o.group.position.set(x, y, z); o.group.rotation.y = ry; G.add(o.group); return o; }, xr = T.hw - T.ledgeD - .36;
  add(barrel(ctx), xr, 0, 16.55, .4); add(barrel(ctx), xr - .08, 0, 15.86, 1.9); add(crate(ctx), xr - .02, 0, 14.95, .12); add(sack(ctx), xr - .5, 0, 16.2, .8); add(sack(ctx), T.hw - .2, T.ledgeH, 15.4, 2.2);
  add(crate(ctx, .5), -xr - .04, 0, 16.4, -.2); add(barrel(ctx), -xr, 0, 15.6, 1.1);
  for (const z of [3.1, 7.9]) { const r = add(wallRing(ctx), -T.hw + .012, 1.25, z); r.group.rotation.y = PI / 2; }
  const w1 = add(cobweb(ctx, .8), -T.hw + .05, T.spring + .55, .06); w1.group.rotation.set(0, 0, -PI / 2); const w2 = add(cobweb(ctx, .6), T.hw - .05, T.spring + .5, .06); w2.group.rotation.set(0, 0, PI);
}
// demo: the dressing in the fort tunnel (sets/fort_tunnel.js, state fort_tunnel): view 0 stores by the stairs, 1 barrel and crate by the door, 2 wall ring, 3 cobweb in the corner (?view=0..3 pins one)
export async function demo(ctx) {
  const T = await (await import('../sets/fort_tunnel.js')).build(ctx, { extra: true }), W = p => T.at(...p).toArray(), pin = ctx.Q.has('view') ? +ctx.Q.get('view') : -1;
  const views = [{ cam: [[-.5, 1.45, 12.2], [.5, .6, 16.0], 46] }, { cam: [[.25, 1.25, 4.1], [-1.3, .45, 2.0], 42] }, { cam: [[-.2, 1.45, 9.6], [-2, 1.25, 7.9], 34] }, { cam: [[-.2, 1.75, 2.6], [-1.9, 2.55, .1], 40] }];
  return { dur: views.length, update(t) { const v = views[pin >= 0 ? pin : Math.min(views.length - 1, Math.floor(t + 1e-6))]; ctx.setState(v.st || 'fort_tunnel'); T.set(v.set || {}); T.update(t);
    ctx.setCam(W(v.cam[0]), W(v.cam[1]), v.cam[2]); } };
}
