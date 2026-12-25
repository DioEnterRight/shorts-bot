// props/ward_bed.js (Cons & Coins, on the Segment Zero engine): a government-hospital WARD BED of about 1990 to 2005, whole: head and foot frames of bent white-enamelled tube with rails and bars,
// angle side rails, a woven flat-strip base, a back rest raised by a crank at the foot (screw, nut and link under the bed), four swivel castors, a rexine mattress that bends with the back rest,
// a white sheet over its sides, a pillow in its cover, a folded red ward blanket and a chart board hanging on the foot rail. No hospital's name is drawn.
// Shapes: sz/ours/blender/ward_bed.py. Facts and what is assumed: sz/ours/models/proof/ward_bed/rounds.md.
// Units: metres, y = 0 the floor, +Z = the foot (crank), head at -Z. Frame 2.0 long, .98 wide, mattress top .62.
//   const K = await build(ctx, { scale = 1, back = 0 }) → { group, set, opens, sections, fixed, drawn, grips, dims, anchors, walk, plain }
//   K.set({ back: 0..1, chart: 0..1, roll: turns, open: { '<opening>': 0..1 } })   back 1 = the back rest at 65 degrees (the crank's six turns go with it). Only the passed fields change.
import * as THREE from 'three';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './ward_bed_mesh.js';
import { PRINT, printReady } from './ward_font.js';
import * as Lt from '../kit/letter.js';
import { RAD, clamp, kit, own, painted, weave, chipped, measure } from './ward_kit.js';

export const DIM = { BACK: 65, TURNS: 6, ZH: -.25, PY: .525, NEUTRAL: .545, BEND: .30 };
const SCREW = { y: .32, z0: -.056, lugY: .448, lugZ: -.70, L: .66 };

// where the nut and the link stand for a back rest at `a` radians
function lift(a) {
  const dy = SCREW.lugY - DIM.PY, dz = SCREW.lugZ - DIM.ZH, y = DIM.PY + dy * Math.cos(a) - dz * Math.sin(a), z = DIM.ZH + dy * Math.sin(a) + dz * Math.cos(a), h = y - SCREW.y, zn = z + Math.sqrt(Math.max(0, SCREW.L ** 2 - h * h));
  return { zn, angle: Math.atan2(h, zn - z) };
}

// the soft things bend over the hinge: a strip of length BEND runs from flat into the raised line (a cubic curve), past it they are carried rigid with the back rest
function bender(meshes) {
  const keep = meshes.map(m => ({ m, p: m.geometry.attributes.position.array.slice(), n: m.geometry.attributes.normal.array.slice() }));
  const { ZH, PY, NEUTRAL, BEND } = DIM, h0 = NEUTRAL - PY, L = BEND / 2;
  return a => {
    const c = Math.cos(a), s = Math.sin(a), P0 = [-L, h0], P1 = [L * c - h0 * s, L * s + h0 * c], k = BEND / 3, Q0 = [P0[0] + k, P0[1]], Q1 = [P1[0] - k * c, P1[1] - k * s];
    for (const { m, p, n } of keep) {
      const P = m.geometry.attributes.position, N = m.geometry.attributes.normal;
      for (let i = 0; i < P.count; i++) {
        const u = ZH - p[i * 3 + 2], h = p[i * 3 + 1] - NEUTRAL;   // u = way towards the head, h = height over the neutral line
        let su, sy, f;
        if (u <= -L || a === 0) { P.setXYZ(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); N.setXYZ(i, n[i * 3], n[i * 3 + 1], n[i * 3 + 2]); continue; }
        if (u >= L) { su = u * c - (h + h0) * s; sy = u * s + (h + h0) * c; f = a; }
        else {
          const t = (u + L) / BEND, v = 1 - t, b0 = v * v * v, b1 = 3 * v * v * t, b2 = 3 * v * t * t, b3 = t * t * t;
          const x = b0 * P0[0] + b1 * Q0[0] + b2 * Q1[0] + b3 * P1[0], y = b0 * P0[1] + b1 * Q0[1] + b2 * Q1[1] + b3 * P1[1];
          const tx = 3 * v * v * (Q0[0] - P0[0]) + 6 * v * t * (Q1[0] - Q0[0]) + 3 * t * t * (P1[0] - Q1[0]), ty = 3 * v * v * (Q0[1] - P0[1]) + 6 * v * t * (Q1[1] - Q0[1]) + 3 * t * t * (P1[1] - Q1[1]);
          f = Math.atan2(ty, tx); su = x - h * Math.sin(f); sy = y + h * Math.cos(f);
        }
        P.setXYZ(i, p[i * 3], PY + sy, ZH - su);
        // the normal turns with the line (in u, y; u runs along -Z)
        const nu = -n[i * 3 + 2], ny = n[i * 3 + 1], cf = Math.cos(f), sf = Math.sin(f);
        N.setXYZ(i, n[i * 3], nu * sf + ny * cf, -(nu * cf - ny * sf));
      }
      P.needsUpdate = N.needsUpdate = true; m.geometry.boundsTree = null; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere();
    }
  };
}

const chartPaper = () => painted(512, 672, (c, w, h, R) => {
  c.fillStyle = '#e6dfc8'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { a: .025, stains: 14 });
  const ink = '#2b3550', T = (t, x, y, size, max = w - 60) => { c.fillStyle = ink; c.font = `800 ${size}px ${PRINT}`; c.textAlign = 'center'; c.fillText(t, x, y, max); };
  T('GOVERNMENT HOSPITAL', w / 2, 58, 33); T('TEMPERATURE CHART', w / 2, 100, 27); c.textAlign = 'left';
  c.font = `800 20px ${PRINT}`; c.fillText('Name ....................   Bed No. 7', 40, 150, w - 80); c.fillText('Ward ......   Date ....................', 40, 188, w - 80);
  c.strokeStyle = 'rgba(160,60,60,.55)'; c.lineWidth = 1.5; const x0 = 62, x1 = w - 36, y0 = 218, y1 = h - 120;
  for (let i = 0; i <= 14; i++) { const x = x0 + (x1 - x0) * i / 14; c.beginPath(); c.moveTo(x, y0); c.lineTo(x, y1); c.stroke(); }
  for (let j = 0; j <= 16; j++) { const y = y0 + (y1 - y0) * j / 16; c.lineWidth = j % 4 ? 1 : 2.5; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); }
  for (let j = 0; j <= 4; j++) T(String(104 - j * 2), 36, y0 + (y1 - y0) * j / 4 + 7, 16);
  c.strokeStyle = '#1d2a6b'; c.lineWidth = 3.5; c.beginPath(); const temps = [.22, .30, .18, .40, .46, .38, .55, .52, .66, .70];
  temps.forEach((q, i) => { const x = x0 + (x1 - x0) * (i + .5) / 14, y = y0 + (y1 - y0) * q; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.stroke();
  temps.forEach((q, i) => { c.beginPath(); c.arc(x0 + (x1 - x0) * (i + .5) / 14, y0 + (y1 - y0) * q, 5, 0, 7); c.fillStyle = '#1d2a6b'; c.fill(); });
  c.strokeStyle = 'rgba(43,53,80,.45)'; c.lineWidth = 2; for (let i = 0; i < 3; i++) { c.beginPath(); for (let x = 46; x < w - 46; x += 9) c.lineTo(x, h - 88 + i * 30 + Math.sin(x * .21 + i) * 4 * R()); c.stroke(); }
});

export async function build(ctx, { scale = 1, back = 0, parent = null } = {}) {
  const [S] = await Promise.all([kit(ctx), printReady()]);
  const group = new THREE.Group(); group.name = 'ward bed'; const inner = new THREE.Group(); inner.name = 'ward bed'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  // cream-white enamel, chipped to the dark iron at its shoulders
  const enamel = own(S.paint('#ebe5cf', { wear: .5, gloss: .72 }), { age: { uAgK: [.8, .85, .7, 1] } });
  // the rails that hands rest on: seen very close
  const rail = chipped(enamel, .019);
  // rexine: green leather-cloth with a shine
  const rexine = own(S.leather, { map: null, color: '#2f6247', roughness: .46, clearcoat: 0, age: { uAgK: [.55, .5, .8, 1], uAgT: [.16, .3, 0, 0] } });
  rexine.aged.U.uAgWear.value.set('#8fae97');
  const linenTile = [1 / .5, 1 / .5];
  const sheet = own(S.cotton, { age: { uAgK: [.35, .1, .25, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#e2ded2'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { thread: 8, a: 0, stains: 60 }); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(${R() < .5 ? '255,253,244' : '150,140,118'},${.06 + R() * .1})`; c.lineWidth = 3 + R() * 14; const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + (R() - .5) * 120, y + (R() - .5) * 60, x + (R() - .5) * 260, y + (R() - .5) * 90); c.stroke(); } }, [1, 1]));
  const pillow = own(S.cotton, { age: { uAgK: [.35, .1, .25, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#e6e2d6'; c.fillRect(0, 0, w, h); weave(c, w, h, R, { thread: 8, a: 0, stains: 16 });
    c.fillStyle = 'rgba(58,84,128,.75)'; for (const [x, q] of [[.83, .016], [.86, .006], [.885, .006]]) c.fillRect(x * w, 0, q * w, h); }));
  // a fine bed linen: the scan's weave three times as close and faint
  for (const m of [sheet, pillow]) { m.normalMap = m.normalMap.clone(); m.normalMap.repeat.set(1 / .09, 1 / .09); m.normalMap.needsUpdate = true; m.normalScale = new THREE.Vector2(.35, .35); }
  // the ward blanket: red wool, two navy bands and thin cream lines near the sides
  const blanket = own(S.cotton, { roughness: 1, age: { uAgK: [.5, .15, .2, 1] } }, painted(1024, 1024, (c, w, h, R) => { c.fillStyle = '#8c1d1a'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 26000; i++) { c.strokeStyle = R() < .5 ? 'rgba(40,6,6,.3)' : 'rgba(212,92,70,.22)'; c.lineWidth = 1 + R() * 1.6; const x = R() * w, y = R() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (R() - .5) * 11, y + (R() - .5) * 11); c.stroke(); }
    for (const x of [.085, .845]) { c.fillStyle = 'rgba(24,38,86,.92)'; c.fillRect(x * w, 0, .07 * w, h); c.fillStyle = 'rgba(214,198,160,.8)'; c.fillRect((x - .018) * w, 0, .007 * w, h); c.fillRect((x + .081) * w, 0, .007 * w, h); } }));
  const masonite = own(S.kraft, { color: '#6b4a30', roughness: .62 });
  const chart = own(S.paper, { normalMap: null, roughnessMap: null, roughness: .85 }, chartPaper());
  const mats = { enamel, rail, rexine, sheet, pillow, blanket, masonite, chart, steel: S.steel, iron: own(S.iron, { age: { uAgK: [.9, .5, .6, 1] } }), rubber: S.rubber, slot: S.slot, bakelite: S.enamel_black };
  const P = unpack(MESH, mats, inner), node = P.nodes, home = {}; for (const n in node) home[n] = node[n].position.clone();
  const soft = []; inner.traverse(m => { if (m.isMesh && /^(mattress|sheet|pillow)/.test(m.name)) soft.push(m); });
  const bend = bender(soft);

  // ── what moves ──
  const st = { back, chart: 0, roll: 0, open: {} }, opens = [];
  let bent = null;
  const wheels = [1, 2, 3, 4].map(i => `castor wheel ${i}`);
  const pose = () => {
    const o = st.open, k = clamp(o['back rest'] ?? o.crank ?? st.back), a = DIM.BACK * RAD * k;
    node['back rest'].rotation.x = a;
    node.crank.rotation.z = node['lift screw'].rotation.z = k * DIM.TURNS * 2 * Math.PI;
    const L = lift(a), rest = lift(0);
    node['lift nut'].position.z = home['lift nut'].z + L.zn - rest.zn;
    node['lift link'].position.z = home['lift link'].z + L.zn - rest.zn;
    node['lift link'].rotation.x = L.angle - rest.angle;
    if (bent !== a) { bend(a); bent = a; }
    node['chart board'].rotation.x = -35 * RAD * clamp(o['chart board'] ?? st.chart);
    for (const w of wheels) node[w].rotation.x = (st.roll + (o.castors || 0)) * 2 * Math.PI;
  };
  const set = (p = {}) => { if (p.back != null) { st.back = p.back; delete st.open['back rest']; delete st.open.crank; } if (p.chart != null) { st.chart = p.chart; delete st.open['chart board']; } if (p.roll != null) st.roll = p.roll;
    if (p.open) { if ('crank' in p.open) delete st.open['back rest']; if ('back rest' in p.open) delete st.open.crank; Object.assign(st.open, p.open); } pose(); return api; };
  const add = o => opens.push({ source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'back rest', part: 'back rest', kind: 'turn', at: 'end', motion: 'lever', limits: { deg: [0, DIM.BACK] }, axis: [1, 0, 0], linked: ['crank'] });
  add({ name: 'crank', part: 'crank', kind: 'turn', at: 'end', motion: 'wheel', limits: { deg: [0, DIM.TURNS * 360] }, axis: [0, 0, 1], linked: ['back rest', 'lift screw', 'lift nut', 'lift link'],
    facts: 'one travel: the screw turns with the crank (6 turns), the nut runs 14 cm towards the head, the link tilts 50 degrees, the back rest rises 65 degrees' });
  add({ name: 'chart board', part: 'chart board', kind: 'turn', at: 'end', motion: 'lever', limits: { deg: [0, 35] }, axis: [-1, 0, 0] });
  add({ name: 'castors', part: 'castor wheel 1', kind: 'turn', at: 'middle', motion: 'wheel', limits: { deg: [0, 360] }, axis: [1, 0, 0], linked: wheels.slice(1) });

  pose();
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const fixed = {};
  const drawn = { 'chart paper': 'a printed paper chart' };
  const api = { group, set, opens, fixed, drawn, sections: [], grips: [], plain: 'one thing of the hospital ward: no rooms',
    dims: measure(group), anchors: { crank: v(0, SCREW.y - .116, 1.11), chart: v(0, .524, 1.03), pillow: v(0, .70, -.70), seat: v(.45, .62, .15), mattress: v(0, .62, .2), foot: v(0, .93, 1.0), railL: v(-.478, .477, .15), railR: v(.478, .477, .15), footRail: v(0, .949, 1.0) },
    walk: { for: 1.8, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  return api;
}

// the walk: low beside the bed, where the raised back frame and the crank are both in the picture; then a cut to the foot for the chart board and a castor. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'under the side', keys: [[0, 3.25, .16, .45, 0, .56, .10, 60], [1.8, 3.2, .14, .20, 0, .58, .08, 60], [3.8, 3.1, .22, .05, 0, .58, .08, 60]] },
  { name: 'the foot', keys: [[4.0, 1.25, .62, 2.55, .05, .45, .90, 40], [6.6, .95, .55, 2.45, .20, .35, .95, 40], [9.0, 1.45, .40, 2.15, .30, .28, .98, 38]] }],
  at: { 'back rest': 1.0, crank: 1.0, 'chart board': 4.6, castors: 7.0 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const flat = { open: { 'back rest': 0, 'chart board': 0 } }, up = { open: { 'back rest': 1, 'chart board': 0 } };
  return stage(ctx, K, { kind: 'floor', views: [
    { pos: [1.55, 1.95, 3.35], look: [0, .42, -.02], fov: 42, set: flat }, { pos: [2.6, 1.40, .55], look: [0, .60, -.10], fov: 40, set: up }, { pos: [.80, .74, 2.20], look: [.04, .43, .95], fov: 36, set: flat }, { pos: [.605, .585, .235], look: [.478, .468, .12], fov: 40, set: flat }, { pos: [.155, 1.045, 1.125], look: [.055, .945, 1.0], fov: 40, set: flat }] });
}
