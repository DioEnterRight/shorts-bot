// props/stage_test.js: the test piece of lib/stage.js: a brass-bound wooden casket with a turned knob and a lid that opens, drawn once on every kind of place.
//   ?m=props/stage_test: t = 0 counter · 1 wall · 2 floor. ?only=all adds 3 yard · 4 street · 5 field · 6 rail; ?only=<kind>,<kind> builds these alone. Not a library model: nothing imports it.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { stage } from '../lib/stage.js';
import { surfaces } from '../lib/aged.js';
const { G } = M;

// a casket k metres wide; wall: it hangs, its back on z = 0 and its middle 1.5 m up
export async function build(ctx, { k = .34, wall = false, parent = null } = {}) {
  const g = new THREE.Group(); g.name = 'stage_test'; (parent || ctx.scene).add(g); const W = k, H = k * .52, D = k * .62, r = k * .012, S = await surfaces(ctx), brass = S.brass, wood = S.walnut, dark = M.matte('#2a1c14', .8);
  const body = new THREE.Group(); body.name = 'casket'; body.position.set(0, wall ? 1.5 - H / 2 : 0, wall ? D / 2 + .001 : 0); g.add(body); const put = (geo, m, n = '', p = body) => { const nr = geo.attributes.normal, ag = new Float32Array(nr.count * 2); for (let i = 0; i < nr.count; i++) { const e = Math.max(Math.abs(nr.getX(i)), Math.abs(nr.getY(i)), Math.abs(nr.getZ(i))); ag[i * 2] = 1; ag[i * 2 + 1] = m === wood ? .7 * (1 - M.sst(.86, .998, e)) : 0; } geo.setAttribute('aAge', new THREE.BufferAttribute(ag, 2)); const q = new THREE.Mesh(geo, m); q.name = n; q.castShadow = q.receiveShadow = true; p.add(q); return q; }, bx = (w, h, d, x, y, z, m, n, p, sw) => put(G.boxUV(G.rbox(w, h, d, r, 3), { swap: sw }).translate(x, y, z), m, n, p);
  bx(W, H * .10, D, 0, H * .05, 0, wood, 'plinth', body, true); const w = W * .92, d = D * .88, t = k * .03; bx(w, t, d, 0, H * .12, 0, wood, 'bottom', body, true); for (const e of [-1, 1]) { bx(w, H * .58, t, 0, H * .39, e * (d - t) / 2, wood, e > 0 ? 'front' : 'back', body, true); bx(t, H * .58, d - 2 * t, e * (w - t) / 2, H * .39, 0, wood, 'side', body); }
  put(G.boxUV(G.rbox(w - 2.2 * t, H * .02, d - 2.2 * t, r * .5)).translate(0, H * .165, 0), dark, 'lining'); for (const e of [-1, 1]) { bx(w * .22, H * .16, d * .5, e * w * .22, H * .25, 0, brass, e > 0 ? 'weight right' : 'weight left'); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(G.lathe([[0, 0], [k * .030, 0], [k * .034, k * .008], [k * .024, k * .016], [k * .020, H * .30], [k * .026, H * .33], [k * .020, H * .36], [k * .020, H * .56], [k * .030, H * .60], [k * .022, H * .635], [0, H * .64]], 28).translate(x * W * .455, H * .10, z * D * .44), brass, 'column');
  // front: a raised brass ring, a knob that turns
  const zf = d / 2; put(new THREE.TorusGeometry(k * .085, k * .009, 14, 48).translate(0, H * .39, zf), brass, 'ring'); const knob = new THREE.Group(); knob.name = 'knob'; knob.position.set(0, H * .39, zf); body.add(knob); put(G.lathe([[0, 0], [k * .058, 0], [k * .062, k * .008], [k * .055, k * .018], [k * .022, k * .024], [k * .020, k * .044], [k * .040, k * .054], [k * .046, k * .070], [k * .036, k * .086], [0, k * .092]], 36).rotateX(Math.PI / 2), brass, '', knob); put(G.rbox(k * .012, k * .088, k * .014, k * .004, 3).translate(0, 0, k * .089), brass, '', knob);
  // lid on its back edge
  const lid = new THREE.Group(); lid.name = 'lid'; lid.position.set(0, H * .685, -D * .47); body.add(lid); bx(W * .97, H * .075, D * .94, 0, H * .0375, D * .47, wood, '', lid, true); bx(W * .80, H * .085, D * .72, 0, H * .11, D * .47, wood, '', lid, true); for (const [a, b, c, e] of [[W * .82, k * .012, 0, 1], [W * .82, k * .012, 0, -1]]) bx(a, k * .012, b, c, H * .085, D * .47 + e * D * .375, brass, '', lid); for (const e of [-1, 1]) bx(k * .012, k * .012, D * .75, e * W * .405, H * .085, D * .47, brass, '', lid);
  put(G.lathe([[0, 0], [k * .05, 0], [k * .054, k * .008], [k * .03, k * .018], [k * .018, k * .03], [k * .036, k * .052], [k * .040, k * .068], [k * .028, k * .086], [0, k * .094]], 32).translate(0, H * .15, D * .47), brass, '', lid);
  const at = (x, y, z) => [x + body.position.x, y + body.position.y, z + body.position.z], turn = v => { knob.rotation.z = -v * Math.PI / 2; }, lift = v => { lid.rotation.x = -v * 1.25; };
  const opens = [{ name: 'lid', part: 'lid', kind: 'hinge', axis: [1, 0, 0], outline: [at(-w * .4, H * .68, d * .4), at(w * .4, H * .68, d * .4), at(w * .4, H * .68, -d * .4), at(-w * .4, H * .68, -d * .4)], eye: at(0, H * 2.6, D * .5), inside: ['lining', 'weight left', 'weight right', 'front', 'side', 'back'], motion: 'swing', limits: { deg: [0, 71.6] }, source: 'A: test piece', set: lift },
    { name: 'knob', part: 'knob', kind: 'turn', axis: [0, 0, 1], at: 'middle', outline: [at(-k * .07, H * .30, zf), at(k * .07, H * .30, zf), at(k * .07, H * .48, zf), at(-k * .07, H * .48, zf)], eye: at(0, H * .4, zf + k), min: 60, motion: 'knob', limits: { deg: [0, 90] }, source: 'A: test piece', set: turn }];
  return { group: g, opens, sections: [], fixed: {}, drawn: {}, set({ open = {} } = {}) { lift(open.lid ?? 0); turn(open.knob ?? 0); }, dims: { L: W, H, D } };
}

export async function demo(ctx) {
  const V = (k, y = 0, z = 0) => ({ pos: [-k * .95, y + k * .85, z + k * 2.35], look: [0, y + k * .22, z], fov: 38 }), only = ctx.Q.get('only') || 'counter,wall,floor';
  const list = [['counter', { k: .36 }, { pos: [-.46, .46, 1.06], look: [.03, .12, 0], fov: 42, set: { open: { lid: .35, knob: .5 } } }], ['wall', { k: .36, wall: true }, { pos: [-.62, 1.58, 1.25], look: [.02, 1.49, 0], fov: 42 }], ['floor', { k: 1.0 }, { pos: [-1.1, 1.35, 3.3], look: [.15, .62, 0], fov: 48 }],
    ['yard', { k: 2.8 }, { pos: [-3.0, 1.7, 7.4], look: [.2, 1.6, 0], fov: 48 }], ['street', { k: 4.2 }, { pos: [-3.6, 1.6, 10.8], look: [.2, 1.9, 0], fov: 50 }], ['field', { k: 2.4 }, { pos: [-2.6, 1.25, 6.4], look: [.1, 1.2, 0], fov: 48 }], ['rail', { k: 3.4 }, { pos: [-6.5, 2.1, 6.6], look: [.4, 1.1, 0], fov: 46 }]].filter(q => only === 'all' || only.split(',').includes(q[0]));
  const S = []; for (const [kind, o, v] of list) { const K = await build(ctx, { ...o, parent: ctx.scene }); S.push(await stage(ctx, K, { kind, views: [v] })); S.at(-1).show(false); }
  return { dur: S.length, views: list.map(q => q[2]), model: S[0].model, api: S[0].api, update(t) { const i = Math.max(0, Math.min(S.length - 1, Math.floor(t + 1e-6))); S[i].update(0); } };
}
