// props/ward_stool.js (Cons & Coins, on the Segment Zero engine): a REVOLVING WARD STOOL: a round dished steel seat with a rolled rim on a threaded spindle, a bored hub on four bent
// enamelled tube legs in rubber shoes, a chrome foot ring. Turning the seat screws it up. Shapes: sz/ours/blender/ward_stool.py. Facts: sz/ours/models/proof/ward_stool/rounds.md.
// Units: metres, y = 0 the floor, +Z front. Seat .34 across, its top .45 (screwed up .12 more).
//   const K = await build(ctx, { scale = 1 }) → { group, set, opens, …, dims, anchors, walk, plain }
//   K.set({ height: 0..1, turn: turns, open: { seat, 'seat height' } })   height 1 = .12 m higher, the seat goes round with the screw. Only the passed fields change.
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_stool_mesh.js';
import { kit, own, chipped, measure, painted } from './ward_kit.js';

export const DIM = { TOP: .45, RISE: .12, PITCH: .012 };

// the seat's top after years: rubbed pale where people sit, arcs from turning round on it, dull patches, small dings (one picture over the whole seat)
function used() {
  const t = painted(1024, 1024, (c, w, h) => { const R = Lt.rng(31), m = w / 2; c.fillStyle = '#dcdcda'; c.fillRect(0, 0, w, h);
    const g = c.createRadialGradient(m, m, w * .06, m, m, w * .36); g.addColorStop(0, 'rgba(255,255,252,.75)'); g.addColorStop(.7, 'rgba(255,255,250,.35)'); g.addColorStop(1, 'rgba(255,255,250,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) { const x = R() * w, y = R() * h, r = 10 + R() * R() * 90, k = c.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, `rgba(112,100,82,${.07 + R() * .20})`); k.addColorStop(1, 'rgba(112,100,82,0)'); c.fillStyle = k; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 520; i++) { const r = w * (.04 + R() * .45), a = R() * 6.3; c.strokeStyle = R() < .6 ? `rgba(255,255,255,${.25 + R() * .5})` : `rgba(96,88,74,${.14 + R() * .3})`; c.lineWidth = .7 + R() * 1.4; c.beginPath(); c.arc(m + (R() - .5) * 18, m + (R() - .5) * 18, r, a, a + .08 + R() * R() * .8); c.stroke(); }
    for (let i = 0; i < 60; i++) { const x = R() * w, y = R() * h; c.fillStyle = `rgba(70,62,50,${.2 + R() * .45})`; c.beginPath(); c.arc(x, y, 1 + R() * R() * 4.5, 0, 7); c.fill(); } }, [1 / .34, 1 / .34]);
  t.offset.set(.5, .5); return t;
}

export async function build(ctx, { scale = 1, parent = null } = {}) {
  const S = await kit(ctx);
  const group = new THREE.Group(); group.name = 'ward stool'; const inner = new THREE.Group(); inner.name = 'ward stool'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const enamel = own(S.paint('#e3ddc6', { wear: .55, gloss: .65 }), { age: { uAgK: [.7, .25, .5, 1] } }), leg = chipped(enamel, .0128, { seed: 11, clusters: 30 });
  const mats = { enamel, leg, chrome: own(S.nickel, { color: '#a9a49b', roughness: 1.15, envMapIntensity: .75, age: { uAgR: [.8, .5, 1, 1] } }), steel: S.steel, rubber: S.rubber, slot: S.slot, seat: own(S.nickel, { color: '#b6b7b4', map: used(), roughness: .56, envMapIntensity: .95, normalScale: new THREE.Vector2(.25, .25), age: { uAgK: [.7, .5, .7, 1] } }) };   // scratches with no direction: brushing on a turned pan fans out as rays
  const P = unpack(MESH, mats, inner), node = P.nodes, home = node['screw column'].position.y;
  // the screw's axis, which stays put: the seat on its spindle turns about it and climbs the thread
  const swivel = new THREE.Group(); swivel.name = 'seat swivel'; inner.add(swivel); swivel.add(node['screw column']);
  const st = { height: 0, turn: 0, open: {} }, opens = [];
  const pose = () => { const o = st.open, h = Math.max(0, Math.min(1, o['seat height'] ?? st.height)), spin = o.seat || 0;
    node['screw column'].position.y = home + DIM.RISE * h + DIM.PITCH * spin; swivel.rotation.y = spin * 2 * Math.PI; node.seat.rotation.y = (h * DIM.RISE / DIM.PITCH + st.turn) * 2 * Math.PI; };
  const set = (p = {}) => { if (p.height != null) { st.height = p.height; delete st.open['seat height']; } if (p.turn != null) st.turn = p.turn; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const add = o => opens.push({ source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'seat', part: 'seat swivel', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [0, 1, 0], facts: 'a screw stool: one turn lifts the seat 12 mm' });
  add({ name: 'seat height', part: 'screw column', kind: 'push', motion: 'slide', limits: { m: [0, DIM.RISE * scale] }, axis: [0, 1, 0] });
  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, opens, sections: [], grips: [], fixed: {}, drawn: {}, plain: 'one thing of the hospital ward: no rooms', dims: measure(group),
    anchors: { seat: v(0, DIM.TOP, 0), rim: v(0, DIM.TOP, .16), ring: v(0, .132, .168) },
    walk: { for: 1.6, legs: [{ name: 'round the stool', keys: [[0, .95, .80, 1.05, 0, .30, 0, 36], [3, .35, .95, 1.15, 0, .32, 0, 36], [6, -.80, .78, 1.0, 0, .33, 0, 36]] }], at: { seat: .6, 'seat height': 3.2 } } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [.82, .80, 1.02], look: [0, .25, 0], fov: 34, set: { open: { 'seat height': 0 } } }, { pos: [-.55, 1.05, .55], look: [0, .43, 0], fov: 32, set: { open: { 'seat height': 0 } } }, { pos: [.60, .42, .72], look: [0, .34, 0], fov: 32, set: { open: { 'seat height': 1 } } }] });
}
