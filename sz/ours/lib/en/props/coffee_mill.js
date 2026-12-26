// props/coffee_mill.js (Cons & Coins, on the Segment Zero engine): a shop's double-wheel COFFEE MILL of about 1900, whole: two spoked flywheels with rolled rims and gilt striping on one shaft,
// a wooden crank handle on the right wheel, a bolted grinding drum with its grind screw, a waisted pedestal with a cast medallion on a moulded foot, a wooden drawer of ground coffee with its scoop,
// and a brass hopper of beans under a lid on a hinge. Built to sz/ours/MODEL_STANDARD.md section 0.
// Shapes: sz/ours/blender/coffee_mill.py. Facts and what is assumed: sz/ours/models/proof/coffee_mill/rounds.md. No maker's name is drawn.
// Units: metres, y = 0 is the counter, +Z = the clerk's side (drawer, grind screw), the customer stands at -Z. The shaft runs along X. Wheels .48 across, height .65, width .47 with the handle, depth .48 (the drawer runs .15 further).
//   const K = await build(ctx, { scale = 1, turns = 0, open = 0 }) → { group, set, opens, sections, fixed, drawn, grips, dims, anchors, walk, grind }
//   K.set({ wheels: turns, screw: turns, lid: 0..1, drawer: 0..1, open: { '<opening>': 0..1 } })   only the passed fields change
//   K.grind(k) = one batch: the wheels go round three times, then the drawer is pulled out (k 0..1)
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './coffee_mill_mesh.js';

const RAD = Math.PI / 180;
export const DIM = { W: .469, D: .481, H: .652, WHEEL: .481, AXIS: .37, RUN: .15, LID: 115 };

// ground coffee: dark crumbs, a few lighter husks
const crumbs = () => { const n = 512, cv = Lt.canvas(n, n), c = cv.getContext('2d'), R = Lt.rng(31); c.fillStyle = '#4a2b18'; c.fillRect(0, 0, n, n);
  for (let k = 0; k < 9000; k++) { const t = R(); c.fillStyle = t < .55 ? `rgba(20,9,3,${.35 + R() * .5})` : t < .93 ? `rgba(128,82,46,${.3 + R() * .5})` : `rgba(196,152,96,${.3 + R() * .45})`; c.beginPath(); c.ellipse(R() * n, R() * n, 1 + R() * 4.5, 1 + R() * 3, R() * 3.14, 0, 7); c.fill(); }
  const t = Lt.tex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(9, 9); return t; };

export async function build(ctx, { scale = 1, turns = 0, open = 0, parent = null } = {}) {
  await Lt.ready(); const S = await surfaces(ctx);
  const group = new THREE.Group(); group.name = 'coffee mill'; const inner = new THREE.Group(); inner.name = 'coffee mill'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const like = (base, color, more = {}) => { const m = base.clone(); m.color.set(color); Object.assign(m, more); return m; };
  const age = (m, grime, wear) => { if (m.aged) { const K = m.aged.U.uAgK.value; K.x = grime; K.y = wear; } return m; };
  // the casting: red japan, two coats and varnish; rubbed to the iron where hands and sacks have been
  const red = age(S.paint('#8c130e', { wear: .3, gloss: .7 }).clone(), .75, .55);
  const gilt = age(like(S.brass, '#e2b65a', { roughness: S.brass.roughness * .8 }), .45, .25);
  const brass = S.brass.clone(); brass.normalScale?.multiplyScalar(.22);   // spun brass: the handling dents of the common brass read as cracks on the big lid
  const crumbMap = crumbs(), grounds = new THREE.MeshStandardMaterial({ map: crumbMap, bumpMap: crumbMap, bumpScale: 2.2, roughness: .86, metalness: 0, envMapIntensity: .5 });
  const roast = (color, rough) => new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, clearcoat: .35, clearcoatRoughness: .32, envMapIntensity: .8 });
  const mats = { red, gilt, brass, copper: S.copper, steel: S.steel, oak: S.oak, walnut: S.walnut, pine_raw: S.pine_raw, porcelain: S.enamel_white, slot: S.slot, grounds, bean: roast('#2a1308', .36), bean_light: roast('#40200e', .4), bean_dark: roast('#190b05', .55) };
  const P = unpack(MESH, mats, inner), node = P.nodes, home = {}; for (const n in node) home[n] = node[n].position.clone();

  // ── what moves ──
  const st = { wheels: turns, screw: 0, lid: 0, drawer: open, open: {} }, opens = [], clamp = v => Math.max(0, Math.min(1, v));
  const pose = () => { const o = st.open;
    node['mill wheels'].rotation.x = (st.wheels + (o['mill wheels'] || 0)) * 2 * Math.PI;
    node['grind screw'].rotation.z = -(st.screw + (o['grind screw'] || 0)) * 2 * Math.PI;
    node['hopper lid'].rotation.x = -DIM.LID * RAD * clamp(o['hopper lid'] ?? st.lid);
    node['mill drawer'].position.z = home['mill drawer'].z + DIM.RUN * clamp(o['mill drawer'] ?? st.drawer); };
  const set = (p = {}) => { for (const k of ['wheels', 'screw', 'lid', 'drawer']) if (p[k] != null) { st[k] = p[k]; if (k === 'drawer') delete st.open['mill drawer']; if (k === 'lid') delete st.open['hopper lid']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale), add = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'mill wheels', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [1, 0, 0] });
  add({ name: 'grind screw', kind: 'turn', at: 'middle', motion: 'knob', limits: { deg: [0, 360] }, axis: [0, 0, -1] });
  add({ name: 'hopper lid', kind: 'hinge', motion: 'flip', limits: { deg: [0, DIM.LID] }, axis: [-1, 0, 0], outline: [[-.048, .59, -.048], [.048, .59, -.048], [.048, .59, .048], [-.048, .59, .048]].map(V), eye: V([0, .97, .26]), inside: ['beans', 'hopper'] });
  add({ name: 'mill drawer', kind: 'slide', motion: 'slide', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], outline: [[-.087, .036, .122], [.087, .036, .122], [.087, .095, .122], [-.087, .095, .122]].map(V), eye: V([0, .40, .62]), inside: ['ground coffee', 'drawer box', 'coffee scoop', 'stray beans', 'foot'] });
  const ease = t => t * t * (3 - 2 * t), span = (k, a, b) => ease(clamp((k - a) / (b - a)));
  const grind = k => set({ wheels: 3 * span(k, 0, .7), drawer: span(k, .74, 1) });
  const fixed = { drum: 'two iron halves bolted together; the burrs are reached only by taking the mill down', 'drum bolts': 'screwed home', bearings: 'cast with the drum' };
  const drawn = { 'drawer lines': 'painted gilt lines' };
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, grind, opens, fixed, drawn,
    sections: [{ name: 'coffee drawer', box: [[-.082, .041, -.078], [.082, .096, .12]].map(V), eye: V([0, .087, .03]), parts: ['ground coffee', 'drawer box', 'drawer front', 'coffee scoop', 'stray beans', 'knob nut', 'foot'] }],
    grips: [], dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale, wheel: DIM.WHEEL * scale, run: DIM.RUN * scale }, anchors: { hopper: v(0, .59, 0), crank: v(.22, DIM.AXIS + .177, .138), drawer: v(0, .065, .29), screw: v(0, DIM.AXIS, .123), axle: v(0, DIM.AXIS, 0) },
    walk: { for: .9, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  pose(); return api;
}

// the full-model walk: round the right wheel, up over the hopper as its lid lifts, down the front to the grind screw and into the drawer. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'round the mill', keys: [[0, -.95, .62, .80, 0, .33, 0, 36], [2, .62, .60, .96, .02, .36, 0, 36], [4, .42, .90, .62, 0, .48, 0, 34], [6, .10, 1.02, .44, 0, .54, -.03, 34], [8, .14, .56, .70, 0, .36, .06, 32], [10, .18, .52, .66, 0, .12, .14, 34], [12.5, .04, .50, .56, 0, .07, .16, 38]] }],
  at: { 'mill wheels': 1.3, 'hopper lid': 4.6, 'grind screw': 7.6, 'mill drawer': 10.2 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const rest = { open: { 'hopper lid': 0, 'mill drawer': 0 } };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [-1.36, .60, .52], look: [0, .32, 0], fov: 34, set: rest }, { pos: [.84, .76, 1.12], look: [0, .31, .03], fov: 36, set: { open: { 'hopper lid': 0, 'mill drawer': 1 } } },
    { pos: [.06, 1.12, .56], look: [0, .575, -.03], fov: 36, set: { open: { 'hopper lid': 1, 'mill drawer': 0 } } }, { pos: [.26, .46, .68], look: [0, .10, .13], fov: 34, set: { open: { 'hopper lid': 0, 'mill drawer': 1 } } }] });
}
