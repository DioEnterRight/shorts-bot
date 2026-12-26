// props/counter_scale.js (Cons & Coins, on the Segment Zero engine): a shop's white enamelled fan-chart COUNTER SCALE of the 1930s, whole: a hollow moulded base on four levelling feet with a
// spirit level and a rear door on the levers (beam, poise weight, oil damper, spring, knife blocks), a waisted column, a fan-shaped casing glazed on both faces round a printed computing chart
// with a red pointer each side, and a polished pan on its stem. Built to sz/ours/MODEL_STANDARD.md section 0.
// Shapes: sz/ours/blender/counter_scale.py. Facts and what is assumed: sz/ours/models/proof/counter_scale/rounds.md. No maker's name is drawn.
// Units: metres, y = 0 is the counter, +Z = the clerk's side, the customer stands at -Z (the rear door is on that side). The pan is at -X. Width .456, depth .25 with the door's catch, height .576.
//   const K = await build(ctx, { scale = 1, load = 0, open = 0 }) → { group, set, opens, sections, fixed, drawn, grips, dims, anchors, walk, weigh }
//   K.set({ load: 0..1 (0..3 lb), feet: turns, door: 0..1, open: { '<opening>': 0..1 } })   only the passed fields change
//   K.weigh(pounds) = put that weight on the pan: it sinks, the pointers swing
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { fonts, FACE } from './shop_goods_fonts.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './counter_scale_mesh.js';

const RAD = Math.PI / 180;
export const DIM = { W: .456, D: .25, H: .576, SINK: .015, SWEEP: 50, LB: 3, DOOR: 92 };
const FONT = `"${FACE.clarendon}", Georgia, serif`, INK = '#1d1915', RED = '#8e1c14';

const paper = (c, W, H, seed) => { const R = Lt.rng(seed); c.fillStyle = '#efe7d2'; c.fillRect(0, 0, W, H); for (let k = 0; k < 150; k++) { c.fillStyle = `rgba(122,88,42,${R() * .055})`; c.beginPath(); c.ellipse(R() * W, R() * H, 3 + R() * R() * 90, 2 + R() * R() * 60, R() * 3, 0, 7); c.fill(); } };
// the computing chart: ounces on the outer arc, pounds under them, then a row of prices for each rate per pound. side 1: the clerk's (zero at the left); -1: the customer reads it mirrored
const chart = side => { const PX = 4000, W = .38 * PX, H = .25 * PX, cv = Lt.canvas(W, H), c = cv.getContext('2d'), cx = W / 2, cy = .29 * PX; paper(c, W, H, side > 0 ? 5 : 6);
  const at = w => side * (-25 + 50 * w / DIM.LB) * RAD, P = (r, a) => [cx + r * PX * Math.sin(a), cy - r * PX * Math.cos(a)];
  const word = (t, r, a, size, col = INK, max) => { c.save(); c.translate(...P(r, a)); c.rotate(a); c.fillStyle = col; c.font = `400 ${size}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 0, 0, max); c.restore(); };
  const bend = (t, r, size, col = INK) => { c.font = `400 ${size}px ${FONT}`; const L = [...t].map(ch => c.measureText(ch).width * 1.08), total = L.reduce((a, b) => a + b, 0); let x = -total / 2; [...t].forEach((ch, i) => { word(ch, r, (x + L[i] / 2) / (r * PX), size, col); x += L[i]; }); };
  const arc = (r, a0, a1, lw, col = INK) => { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); c.arc(cx, cy, r * PX, a0 - Math.PI / 2, a1 - Math.PI / 2); c.stroke(); };
  const spread = 30 * RAD; arc(.272, -spread, spread, 7); arc(.2555, -spread, spread, 3);
  for (let oz = 0; oz <= 16 * DIM.LB; oz++) { const a = at(oz / 16), lb = oz % 16 === 0, half = oz % 8 === 0, q = oz % 4 === 0; c.strokeStyle = lb ? RED : INK; c.lineWidth = lb ? 9 : half ? 6 : q ? 5 : 3; c.beginPath(); c.moveTo(...P(.2715, a)); c.lineTo(...P(lb ? .252 : half ? .2575 : q ? .260 : .2635, a)); c.stroke(); }
  for (let oz = 0; oz <= 16 * DIM.LB; oz += 4) { const a = at(oz / 16); oz % 16 ? word(String(oz % 16), .2445, a, 34) : word(String(oz / 16), .241, a, 74, RED); }
  arc(.230, -spread, spread, 5);
  const RATES = [10, 20, 30, 40, 50, 60];
  RATES.forEach((rate, i) => { const r = .214 - i * .0168; if (i % 2 === 0) arc(r, at(0), at(DIM.LB), 62, 'rgba(160,120,60,.14)'); word(`${rate}¢`, r, side * -28.6 * RAD, 30, RED, 66);
    for (let q = 1; q <= 2 * DIM.LB; q++) { const cents = rate * q / 2, t = cents < 100 ? String(cents) : (cents / 100).toFixed(2); word(t, r, at(q / 2), 42 - 10 * i / 5, INK, .0158 * PX * r / .14); } });
  arc(.118, -spread, spread, 4); bend('COMPUTING SCALE', .106, side > 0 ? 27 : 21); bend('3 LB. CAPACITY', .0925, side > 0 ? 21 : 18, RED);
  return Lt.tex(cv); };
const badge = () => { const W = 640, H = 280, cv = Lt.canvas(W, H), c = cv.getContext('2d'); paper(c, W, H, 9); c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeStyle = RED; c.lineWidth = 7; c.beginPath(); c.ellipse(W / 2, H / 2, W * .445, H * .40, 0, 0, 7); c.stroke(); c.fillStyle = INK; c.font = `400 76px ${FONT}`; c.fillText('HONEST', W / 2, H * .37, 440); c.fillText('WEIGHT', W / 2, H * .66, 460); return Lt.tex(cv); };
const plaque = () => { const W = 832, H = 240, cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.fillStyle = '#171b19'; c.fillRect(0, 0, W, H); c.strokeStyle = '#c9a352'; c.lineWidth = 6; c.strokeRect(22, 22, W - 44, H - 44); c.fillStyle = '#d8b566'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 72px ${FONT}`; c.fillText('NO SPRINGS', W / 2, H * .36, W - 110); c.font = `400 50px ${FONT}`; c.fillText('WATCH THE POINTER', W / 2, H * .68, W - 110); return Lt.tex(cv); };

export async function build(ctx, { scale = 1, load = 0, open = 0, parent = null } = {}) {
  await Promise.all([Lt.ready(), fonts()]); const S = await surfaces(ctx);
  const group = new THREE.Group(); group.name = 'counter scale'; const inner = new THREE.Group(); inner.name = 'counter scale'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const age = (m, grime, wear) => { const K = m.aged.U.uAgK.value; K.x = grime; K.y = wear; return m; };
  const print = (map, rough = .55) => new THREE.MeshStandardMaterial({ map, roughness: rough, metalness: 0, envMapIntensity: .6 });
  const enamel = age(S.enamel_white.clone(), .75, .55); enamel.color.set('#e4e2da');
  const glass = S.glass.clone(); glass.opacity = .035; glass.color.set('#6d7d7c'); glass.envMapIntensity = .6;
  // the pan: stainless, brushed one way, the light drawn out across the brushing
  const pan = new THREE.MeshPhysicalMaterial({ color: '#cfccc4', metalness: 1, roughness: .34, anisotropy: .75, envMapIntensity: 1.15 });
  if (S.steel.roughnessMap) { pan.roughnessMap = S.steel.roughnessMap.clone(); pan.roughnessMap.needsUpdate = true; pan.roughness = .55; }
  const mats = { enamel, nickel: S.nickel, steel: S.steel, brass: S.brass, iron: S.cast_iron, rust: new THREE.MeshStandardMaterial({ color: '#8a5f3a', roughness: .7, metalness: .3 }), japan: S.paint('#35473d', { wear: .2, gloss: .45 }), slot: S.slot, glass, pan, pointer_red: S.paint('#b3231b', { wear: .12, gloss: .6 }),
    chart: print(chart(1)), chart_back: print(chart(-1)), badge: print(badge(), .4), plaque: print(plaque(), .35), spirit: new THREE.MeshPhysicalMaterial({ color: '#9fae46', roughness: .12, clearcoat: 1 }), bubble: new THREE.MeshPhysicalMaterial({ color: '#e8eec4', roughness: .05, clearcoat: 1 }) };
  const P = unpack(MESH, mats, inner), node = P.nodes, home = {}; for (const n in node) home[n] = node[n].position.clone();

  // ── what moves ──
  const st = { load, feet: 0, door: open, open: {} }, opens = [], clamp = v => Math.max(0, Math.min(1, v));
  const pose = () => { const o = st.open, sink = clamp(o['scale pan'] ?? st.load);
    node['scale pan'].position.y = home['scale pan'].y - DIM.SINK * sink; node['works beam'].rotation.z = 3 * RAD * sink;   // the pan bears on the short arm of the beam
    node['scale pointer'].rotation.z = -DIM.SWEEP * RAD * sink;
    node['rear door'].rotation.x = -DIM.DOOR * RAD * clamp(o['rear door'] ?? st.door);
    for (let i = 1; i <= 4; i++) node[`levelling foot ${i}`].rotation.y = (st.feet + (o[`levelling foot ${i}`] || 0)) * 2 * Math.PI; };
  const set = (p = {}) => { for (const k of ['load', 'feet', 'door']) if (p[k] != null) { st[k] = p[k]; if (k === 'load') delete st.open['scale pan']; if (k === 'door') delete st.open['rear door']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const weigh = pounds => set({ load: clamp(pounds / DIM.LB) });
  const V = p => p.map(v => v * scale), add = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'scale pan', kind: 'push', motion: 'push', limits: { m: [0, DIM.SINK * scale] }, axis: [0, -1, 0], linked: ['scale pointer', 'works beam'] });
  for (let i = 1; i <= 4; i++) add({ name: `levelling foot ${i}`, kind: 'turn', at: 'middle', motion: 'knob', limits: { deg: [0, 360] }, axis: [0, 1, 0] });
  add({ name: 'rear door', kind: 'hinge', motion: 'flip', limits: { deg: [0, DIM.DOOR] }, axis: [-1, 0, 0], outline: [[-.135, .046, -.113], [.060, .046, -.113], [.060, .084, -.113], [-.135, .084, -.113]].map(V), eye: V([-.06, .17, -.46]), inside: ['beam', 'poise weight', 'oil damper', 'return spring', 'knife blocks', 'base', 'lining', 'tare screw', 'link rod'] });
  const fixed = {};
  const drawn = { chart: 'a printed card', badge: 'a printed card under a ring', plaque: 'a lettered plate', chips: 'chips in the enamel' };
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, weigh, opens, fixed, drawn,
    sections: [{ name: 'lever works', box: [[-.132, .049, -.110], [.057, .083, .069]].map(V), eye: V([-.050, .076, -.102]), parts: ['beam', 'poise weight', 'oil damper', 'return spring', 'knife blocks', 'lining', 'tare screw', 'rear door'] }],
    grips: [], dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale, sink: DIM.SINK * scale }, anchors: { pan: v(-.125, .156, 0), chart: v(.035, .46, .032), door: v(-.035, .077, -.135), level: v(.176, .11, .04) },
    walk: { for: .9, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  pose(); return api;
}

// the full-model walk: the chart from the clerk's side as the pan takes a load, down to the feet, round past the pan to the customer's side, the rear door, the back feet. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'round the scale', keys: [[0, .66, .56, 1.04, 0, .29, 0, 36], [2, .10, .48, 1.10, .01, .32, 0, 34], [4, -.56, .44, .80, -.03, .24, 0, 34], [5.5, -.44, .14, .72, -.02, .05, .02, 34], [7.5, -.90, .34, .06, -.04, .18, 0, 36], [9, -.30, .22, -.72, -.04, .08, -.08, 32], [10.5, -.16, .22, -.70, -.05, .07, -.08, 32], [11.4, -.32, .15, -.62, -.15, .03, -.07, 34], [12.7, .32, .15, -.62, .16, .02, -.07, 34], [14, .36, .17, -.60, .16, .02, -.07, 34]] }],
  at: { 'scale pan': 1.6, 'levelling foot 1': 5.0, 'levelling foot 2': 5.9, 'rear door': 9.2, 'levelling foot 3': 10.8, 'levelling foot 4': 12.8 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'rear door': 0 };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [.70, .60, 1.12], look: [0, .28, 0], fov: 36, set: { load: 0, open: shut } }, { pos: [-.10, .44, 1.22], look: [0, .30, 0], fov: 32, set: { load: .6, open: shut } },
    { pos: [-.30, .25, -.78], look: [-.02, .13, -.05], fov: 34, set: { load: 0, open: { 'rear door': 1 } } }, { pos: [-.98, .66, .86], look: [-.02, .24, 0], fov: 32, set: { load: .35, open: shut } }] });
}
