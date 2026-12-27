// props/ward_drip.js (Cons & Coins, on the Segment Zero engine): a ward DRIP STAND with its saline: five enamelled legs on swivel castors, a bored chrome tube with a clamp knob, a pole that
// slides up with four hooks, an inverted soft bottle of normal saline with its printed label, the drip chamber, the clear line and its blue roller clamp. No maker's name.
// Shapes: sz/ours/blender/ward_drip.py. Facts: sz/ours/models/proof/ward_drip/rounds.md.
// Units: metres, y = 0 the floor, +Z front. 1.65 high, .30 more with the pole out.
//   const K = await build(ctx, { scale = 1, level = .7 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ level: 0..1, height: 0..1, clamp: 0..1, knob: turns, open: { … } })   level = saline left in the bottle
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_drip_mesh.js';
import { PRINT, printReady } from './ward_font.js';
import { kit, own, painted, measure } from './ward_kit.js';

export const DIM = { RISE: .30, BX: .082 };
// the bottle inside, mouth down: [height, radius]
const INNER = [[1.374, .010], [1.386, .013], [1.404, .030], [1.418, .0345], [1.530, .0345], [1.545, .030]];

const label = () => painted(1024, 512, (c, w, h) => {
  c.fillStyle = '#eef0ea'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d5c8e'; c.fillRect(0, 0, w, 78); c.fillRect(0, h - 26, w, 26);
  const T = (t, x, y, size, col = '#17222c', max = 520) => { c.fillStyle = col; c.font = `800 ${size}px ${PRINT}`; c.textAlign = 'center'; c.fillText(t, x, y, max); };
  // upside down on the shelf, right way up on the hook
  T('NORMAL SALINE', w * .5, 56, 50, '#ffffff'); T('Sodium Chloride Injection I.P.', w * .5, 140, 36); T('0.9 % w/v', w * .5, 222, 68, '#1d5c8e'); T('500 ml', w * .5, 296, 48);
  T('Sterile and pyrogen free', w * .5, 356, 26); T('GOVT. SUPPLY  NOT FOR SALE', w * .5, 412, 30, '#9a2b22');
  for (let i = 0; i <= 20; i++) { const y = 100 + i * 18; c.fillStyle = '#17222c'; c.fillRect(30, y, i % 5 ? 26 : 46, 3); if (!(i % 5)) { c.font = `800 22px ${PRINT}`; c.textAlign = 'left'; c.fillText(String(500 - i * 25), 84, y + 8); } }
});

export async function build(ctx, { scale = 1, level = .82, parent = null } = {}) {
  const [S] = await Promise.all([kit(ctx), printReady()]);
  const group = new THREE.Group(); group.name = 'ward drip'; const inner = new THREE.Group(); inner.name = 'ward drip'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const enamel = own(S.paint('#e3ddc6', { wear: .55, gloss: .65 }), { age: { uAgK: [.85, .9, .7, 1] } });
  const nylon = new THREE.MeshPhysicalMaterial({ color: '#dcd9cc', roughness: .38, clearcoat: .3 }), blue = new THREE.MeshPhysicalMaterial({ color: '#2a5fa8', roughness: .35, clearcoat: .4 });
  const mats = { enamel, steel: S.nickel, rubber: S.rubber, slot: S.slot, bakelite: S.enamel_black, nylon, blue };
  const P = unpack(MESH, mats, inner), node = P.nodes, pole = node['drip pole'], home = pole.position.y, rollerHome = node['clamp roller'].position.y;

  // ── the clear things, riding on the pole ──
  const hang = new THREE.Group(); hang.position.set(0, -home, 0); pole.add(hang);
  const clear = (opacity, color = '#e4eef0', rough = .08) => ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color, roughness: rough, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.6, transparent: true, opacity, depthWrite: false }));
  const lathe = (pts, mat, name, x = DIM.BX, seg = 48) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([y, r]) => new THREE.Vector2(r, y)), seg), mat); m.name = name; m.position.x = x; m.renderOrder = 2; m.receiveShadow = true; hang.add(m); return m; };
  lathe([[1.372, .0128], [1.386, .0150], [1.404, .0355], [1.418, .0372], [1.530, .0372], [1.546, .0330], [1.555, .0200], [1.557, .0001]], clear(.20), 'saline bottle');
  for (const y of [1.452, 1.500]) lathe([[y - .002, .0372], [y, .0381], [y + .002, .0372]], clear(.35), 'saline bottle');
  const tag = new THREE.Mesh(new THREE.CylinderGeometry(.0377, .0377, .074, 40, 1, true, -1.45, 3.5), new THREE.MeshPhysicalMaterial({ map: label(), roughness: .5, clearcoat: .25 }));
  tag.name = 'bottle label'; tag.position.set(DIM.BX, 1.464, 0); tag.castShadow = tag.receiveShadow = true; hang.add(tag);
  const water = new THREE.MeshPhysicalMaterial({ color: '#8fc6dc', roughness: .04, clearcoat: 1, envMapIntensity: 1.6, transparent: true, opacity: .58, depthWrite: false }); ctx.keepAlpha(water);
  const saline = lathe([[1.374, .001], [1.375, .001]], water, 'saline');
  const meniscus = new THREE.Mesh(new THREE.TorusGeometry(.0343, .0012, 8, 48), new THREE.MeshPhysicalMaterial({ color: '#f2fbff', roughness: .1, clearcoat: 1, emissive: '#6d8d99', emissiveIntensity: .35 })); meniscus.name = 'saline surface'; meniscus.rotation.x = Math.PI / 2; meniscus.position.x = DIM.BX; hang.add(meniscus);
  lathe([[1.270, .0118], [1.318, .0118]], clear(.22), 'drip chamber');
  lathe([[1.2701, .0001], [1.2702, .0110], [1.287, .0110], [1.2871, .0001]], water, 'chamber pool');
  lathe([[1.316, .0014], [1.318, .0014]], nylon, 'drip nozzle');
  const drop = new THREE.Mesh(new THREE.SphereGeometry(.0026, 14, 10), water); drop.name = 'drop'; drop.scale.y = 1.35; drop.position.set(DIM.BX, 1.3135, 0); hang.add(drop);
  // the line: from the chamber down through the clamp, round in a slack loop and up to the parked connector
  const way = [[DIM.BX, 1.248, 0], [DIM.BX, 1.15, 0], [DIM.BX, 1.072, 0], [DIM.BX, 1.04, 0], [DIM.BX, 1.008, 0], [DIM.BX + .012, .86, .004], [DIM.BX + .028, .70, .012], [DIM.BX + .016, .57, .022], [.070, .545, .030], [.052, .60, .032], [.046, .68, .029], [.046, .727, .028]].map(p => new THREE.Vector3(...p));
  const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(way, false, 'centripetal'), 220, .0022, 10), clear(.55, '#d4e2e4', .12)); line.name = 'drip line'; line.castShadow = true; line.renderOrder = 2; hang.add(line);

  const st = { level: -1, height: 0, clamp: 0, knob: 0, open: {} }, opens = [], clamp = v => Math.max(0, Math.min(1, v));
  const fill = k => { const top = 1.374 + .171 * clamp(k), pts = [new THREE.Vector2(.0001, 1.3745)]; let r = INNER[0][1];
    for (let i = 0; i < INNER.length; i++) { const [y, q] = INNER[i]; if (y <= top) { pts.push(new THREE.Vector2(q, Math.max(y, 1.375))); r = q; } else { const [a, p] = INNER[i - 1] || INNER[0]; r = p + (q - p) * (top - a) / (y - a); break; } }
    pts.push(new THREE.Vector2(r, top), new THREE.Vector2(.0001, top)); saline.geometry.dispose(); saline.geometry = new THREE.LatheGeometry(pts, 48); saline.visible = meniscus.visible = k > .01; meniscus.position.y = top; meniscus.scale.setScalar(r / .0345); };
  const pose = () => { const o = st.open;
    pole.position.y = home + DIM.RISE * clamp(o['drip pole'] ?? st.height);
    node['clamp roller'].position.y = rollerHome - .026 * clamp(o['clamp roller'] ?? st.clamp);
    node['height knob'].rotation.x = (st.knob + (o['height knob'] || 0) * .75) * 2 * Math.PI;
    for (let i = 1; i <= 5; i++) node[`castor wheel ${i}`].rotation.x = (o.castors || 0) * 2 * Math.PI; };
  const set = (p = {}) => { if (p.level != null && p.level !== st.level) { st.level = p.level; fill(p.level); } for (const [k, n] of [['height', 'drip pole'], ['clamp', 'clamp roller']]) if (p[k] != null) { st[k] = p[k]; delete st.open[n]; } if (p.knob != null) st.knob = p.knob; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const add = o => opens.push({ source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'height knob', part: 'height knob', kind: 'turn', at: 'middle', motion: 'knob', limits: { deg: [0, 270] }, axis: [1, 0, 0] });
  add({ name: 'drip pole', part: 'drip pole', kind: 'push', motion: 'slide', limits: { m: [0, DIM.RISE * scale] }, axis: [0, 1, 0] });
  add({ name: 'clamp roller', part: 'clamp roller', kind: 'push', motion: 'slide', limits: { m: [0, .026 * scale] }, axis: [0, -1, 0] });
  add({ name: 'castors', part: 'castor wheel 1', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [1, 0, 0], linked: [2, 3, 4, 5].map(i => `castor wheel ${i}`) });
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: { 'bottle label': 'a printed paper label' }, plain: 'one thing of the hospital ward: no rooms', dims: null,
    anchors: { bottle: v(DIM.BX, 1.47, 0), chamber: v(DIM.BX, 1.29, 0), clamp: v(DIM.BX, 1.04, .012), connector: v(.046, .76, .028), hooks: v(0, 1.63, 0) },
    walk: { for: 1.4, legs: [{ name: 'the clamp and the knob', keys: [[0, .52, 1.30, .62, .05, 1.17, 0, 36], [2.2, .30, 1.10, .34, .06, 1.06, 0, 30], [3.9, .26, 1.06, .30, .08, 1.05, 0, 30]] },
      { name: 'the pole', keys: [[4.0, 1.5, 1.55, 1.9, 0, 1.15, 0, 40], [6.4, .9, 1.45, 2.1, 0, 1.15, 0, 40]] },
      { name: 'the foot', keys: [[6.5, .75, .42, .85, 0, .10, 0, 36], [8.5, .15, .50, 1.05, 0, .10, 0, 36]] }], at: { 'height knob': .3, 'clamp roller': 2.3, 'drip pole': 4.3, castors: 6.8 } } };
  set({ level }); api.dims = measure(group); return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { level: .82, open: { 'drip pole': 0 } };
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [1.6, 1.45, 2.75], look: [0, .84, 0], fov: 38, set: rest }, { pos: [.36, 1.52, .54], look: [.06, 1.40, 0], fov: 32, set: rest }, { pos: [.34, 1.14, .42], look: [.07, 1.05, 0], fov: 30, set: rest }, { pos: [.82, .55, .95], look: [0, .11, 0], fov: 34, set: rest }] });
}
