// props/cash_register.js (Cons & Coins, on the Segment Zero engine): a counter CASH REGISTER of about 1905, whole: a smooth brushed-brass case with rounded shoulders and a bowed lid,
// a raised trim line and a cast rosette on each cheek, twenty keys with values under glass in nickel cups, a framed amount window with four tablets that rise, a crank, a lid lock with its key,
// on a stained plank drawer case whose drawer runs out with five lanes, coin bowls, coins and notes under spring clips.
// Built to sz/ours/MODEL_STANDARD.md section 0. Shapes: sz/ours/blender/cash_register.py. Facts and what is assumed: sz/ours/models/proof/cash_register/rounds.md. No maker's name is drawn.
// Units: metres, y = 0 is the counter, +Z = the clerk's side (keys, drawer), the customer stands at -Z. Width .46 (.54 with the crank), depth .43, height .61.
//   const K = await build(ctx, { scale = 1, amount = .25, open = 0 }) → { group, set, opens, sections, fixed, drawn, grips, dims, anchors, walk, VALUES, ring }
//   K.set({ amount: dollars (0 … 9.99), up: 0..1 (the tablets), drawer: 0..1, press: { 7: 1 } (key 1…20), crank: turns, open: { '<opening>': 0..1 } })   only the passed fields change
//   K.ring(k, { key, amount }) = one sale: the key goes down and up, the crank turns once, the tablets rise with the amount, the drawer springs out (k 0..1)
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { fonts, FACE } from './shop_goods_fonts.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './cash_register_mesh.js';

const RAD = Math.PI / 180, SL = Math.hypot(.19, .264), N = [0, .19 / SL, .264 / SL];   // the slope of the keys (blender/cash_register.py CH) and its normal
export const DIM = { W: .46, D: .43, H: .61, RUN: .29, RISE: .082, PUSH: .007 };
// the values on the keys, top row first, from the clerk's left
export const VALUES = ['50¢', '75¢', '$1', '$2', '$5', '20¢', '25¢', '30¢', '35¢', '40¢', '6¢', '8¢', '10¢', '12¢', '15¢', '1¢', '2¢', '3¢', '4¢', '5¢'];
const FONT = `"${FACE.clarendon}", Georgia, serif`, INK = '#1b1714';

const keyCards = () => { const s = 256, cv = Lt.canvas(5 * s, 4 * s), c = cv.getContext('2d'); c.textAlign = 'center'; c.textBaseline = 'middle';
  VALUES.forEach((v, i) => { const x = (i % 5 + .5) * s, y = (Math.floor(i / 5) + .5) * s; c.fillStyle = '#ece4d0'; c.fillRect(x - s / 2, y - s / 2, s, s); const g = c.createRadialGradient(x, y, s * .2, x, y, s * .5); g.addColorStop(0, 'rgba(120,90,40,0)'); g.addColorStop(1, 'rgba(120,90,40,.38)'); c.fillStyle = g; c.fillRect(x - s / 2, y - s / 2, s, s);
    c.strokeStyle = INK; c.lineWidth = 7; c.beginPath(); c.arc(x, y, s * .425, 0, 7); c.stroke(); c.fillStyle = INK; c.font = `400 ${v.length > 2 ? 104 : 132}px ${FONT}`; c.fillText(v, x, y + 6, s * .7); }); return Lt.tex(cv); };
const note = (word, num, seed) => { const cv = Lt.canvas(1024, 416), c = cv.getContext('2d'), R = Lt.rng(seed), W = 1024, H = 416; c.fillStyle = '#c9c8a8'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(58,84,58,.5)'; c.lineWidth = 1.6;
  for (let k = 0; k < 26; k++) { c.beginPath(); for (let x = 0; x <= W; x += 8) { const y = H / 2 + Math.sin(x / 52 + k * .24) * (H * .40) * Math.cos(k * .12); x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  c.strokeStyle = '#33503a'; c.lineWidth = 16; c.strokeRect(24, 24, W - 48, H - 48); c.lineWidth = 4; c.strokeRect(44, 44, W - 88, H - 88); c.fillStyle = '#c9c8a8'; c.beginPath(); c.ellipse(W / 2, H / 2, 150, 128, 0, 0, 7); c.fill(); c.lineWidth = 7; c.stroke(); c.fillStyle = '#2d4633'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `400 170px ${FONT}`; c.fillText(num, W / 2, H / 2 + 8); c.font = `400 82px ${FONT}`; for (const [x, y] of [[110, 100], [W - 110, 100], [110, H - 96], [W - 110, H - 96]]) c.fillText(num, x, y); c.font = `400 46px ${FONT}`; for (const x of [230, W - 230]) c.fillText(word, x, H / 2, 190);
  for (let k = 0; k < 90; k++) { c.fillStyle = `rgba(70,52,28,${R() * .07})`; c.beginPath(); c.ellipse(R() * W, R() * H, 6 + R() * 70, 4 + R() * 40, R() * 3, 0, 7); c.fill(); } return Lt.tex(cv); };

export async function build(ctx, { scale = 1, amount = .25, open = 0, parent = null } = {}) {
  await Promise.all([Lt.ready(), fonts()]); const S = await surfaces(ctx);
  const group = new THREE.Group(); group.name = 'cash register'; const inner = new THREE.Group(); inner.name = 'cash register'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const print = (map, rough = .7) => new THREE.MeshStandardMaterial({ map, roughness: rough });
  // the four tablets "$" "0." "2" "5": the left half of each picture faces the clerk, the right half the customer (who reads them from the other end); drawn again when the amount changes
  const TW = 256, TH = 480, tab = [0, 1, 2, 3].map(() => { const cv = Lt.canvas(2 * TW, TH); return { cv, t: Lt.tex(cv), now: null }; });
  const write = v => { const s = Math.max(0, Math.min(9.99, v)).toFixed(2), Q = ['$', `${s[0]}.`, s[2], s[3]]; Q.forEach((q, i) => { const T = tab[i], b = Q[3 - i]; if (T.now === q + b) return; T.now = q + b; const c = T.cv.getContext('2d');
    [q, b].forEach((w, k) => { c.save(); c.translate(k * TW, 0); c.fillStyle = '#e9dfc6'; c.fillRect(0, 0, TW, TH); const g = c.createLinearGradient(0, 0, 0, TH); g.addColorStop(0, 'rgba(110,80,36,.28)'); g.addColorStop(.16, 'rgba(110,80,36,0)'); g.addColorStop(.8, 'rgba(110,80,36,0)'); g.addColorStop(1, 'rgba(110,80,36,.34)'); c.fillStyle = g; c.fillRect(0, 0, TW, TH);
      c.fillStyle = INK; c.font = `400 300px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const m = c.measureText(w[0]), h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent; c.translate(w.length > 1 ? TW / 2 - 14 : TW / 2, TH / 2); c.scale(Math.min(1, (w.length > 1 ? 196 : 214) / m.width), 1.22); c.fillText(w[0], 0, m.actualBoundingBoxAscent - h / 2); if (w.length > 1) { c.beginPath(); c.arc(m.width / 2 + 26, m.actualBoundingBoxAscent - h / 2 - 17, 21, 0, 7); c.fill(); } c.restore(); }); T.t.needsUpdate = true; }); };
  write(amount);
  // the case is one big smooth casting seen from a hand's breadth: finer and shallower brushing than the shared satin, softer shine; the mouldings are polished without hammer marks
  const finer = (base, k, bump, rough) => { const m = base.clone(); for (const n of ['normalMap', 'roughnessMap']) if (m[n]) { m[n] = m[n].clone(); m[n].repeat.multiplyScalar(k); m[n].needsUpdate = true; } m.normalScale.multiplyScalar(bump); m.roughness *= rough; return m; };
  const satin = finer(S.satin, 2, .34, .56), brass = finer(S.brass, 1.6, .22, 1.15); satin.roughnessMap = null; satin.color.set('#b39763');
  { const T = satin.aged.U.uAgT.value; T.x = .07; T.y = .22; T.z = .3; }   // tone, smudges and tarnish: a case that is wiped every morning
  const glass = S.glass.clone(); glass.opacity = .03; glass.color.set('#5f6d6c'); glass.envMapIntensity = .55;   // the amount and the values are read through it
  const mats = { satin, brass, nickel: S.nickel, copper: S.copper, walnut: S.walnut, oak_dark: S.oak_dark, slot: S.slot, glass, keycard: print(keyCards(), .55), note0: print(note('ONE', '1', 3), .9), note1: print(note('TWO', '2', 5), .9), note2: print(note('FIVE', '5', 8), .9), ...Object.fromEntries(tab.map((T, i) => [`tablet${i + 1}`, print(T.t, .5)])) };
  const P = unpack(MESH, mats, inner, { names: { walnut: 'case floor' } }), node = P.nodes, home = {}; for (const n in node) home[n] = node[n].position.clone();

  // the tablets ride on wires behind the glass and stay up: part of the machine, not things lying about
  for (let i = 1; i <= 4; i++) node[`amount tablet ${i}`].userData.szFixed = true;

  // ── what moves ──
  const st = { up: 1, drawer: open, crank: 0, press: {}, open: {} }, opens = [], ax = new THREE.Vector3(...N), clamp = v => Math.max(0, Math.min(1, v));
  const pose = () => { const o = st.open, at = (n, x, y, z) => node[n].position.set(home[n].x + x, home[n].y + y, home[n].z + z);
    at('register drawer', 0, 0, DIM.RUN * clamp(o['register drawer'] ?? st.drawer)); for (let i = 1; i <= 20; i++) { const n = `register key ${i}`, d = -DIM.PUSH * clamp(o[n] ?? st.press[i] ?? 0); at(n, 0, d * N[1], d * N[2]); }
    for (let i = 1; i <= 4; i++) { const n = `amount tablet ${i}`; at(n, 0, DIM.RISE * clamp(o[n] ?? st.up), 0); } node['register crank'].rotation.x = -((o['register crank'] || 0) + st.crank) * 2 * Math.PI; node['register lock'].quaternion.setFromAxisAngle(ax, -(o['register lock'] || 0) * 90 * RAD); };
  const set = (p = {}) => { if (p.amount != null) write(p.amount); for (const k of ['up', 'drawer', 'crank']) if (p[k] != null) { st[k] = p[k]; if (k === 'drawer') delete st.open['register drawer']; if (k === 'up') for (let i = 1; i <= 4; i++) delete st.open[`amount tablet ${i}`]; } if (p.press) st.press = { ...p.press }; if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale), add = o => opens.push({ part: o.name, source: 'A', set: k => set({ open: { [o.name]: k } }), ...o });
  add({ name: 'register drawer', kind: 'slide', motion: 'slide', limits: { m: [0, DIM.RUN * scale] }, axis: [0, 0, 1], outline: [[-.195, .018, .215], [.195, .018, .215], [.195, .085, .215], [-.195, .085, .215]].map(V), eye: V([0, .33, .85]), inside: ['notes', 'coins', 'coin bowls', 'dividers', 'drawer box', 'note clips', 'case lining'] });
  for (let i = 1; i <= 20; i++) add({ name: `register key ${i}`, kind: 'push', motion: 'push', limits: { m: [0, DIM.PUSH * scale] }, axis: N.map(v => -v) });
  for (let i = 1; i <= 4; i++) add({ name: `amount tablet ${i}`, kind: 'push', motion: 'rise', limits: { m: [0, DIM.RISE * scale] }, axis: [0, 1, 0] });
  add({ name: 'register crank', kind: 'turn', at: 'end', motion: 'crank', limits: { deg: [0, 360] }, axis: [-1, 0, 0] });
  add({ name: 'register lock', kind: 'turn', at: 'middle', motion: 'key', limits: { deg: [0, 90] }, axis: N });
  const ease = t => t * t * (3 - 2 * t), span = (k, a, b) => ease(clamp((k - a) / (b - a)));
  const ring = (k, { key = 7, amount: v = null } = {}) => set({ ...(v != null && k > .3 ? { amount: v } : {}), press: { [key]: span(k, 0, .12) - span(k, .2, .32) }, crank: span(k, .24, .66), up: k < .3 ? 1 - span(k, .24, .3) : span(k, .4, .62), drawer: span(k, .66, .86) });
  const fixed = { 'amount frame': 'cast in one with the lid plate', 'amount glass': 'the panes are puttied into the frame', lid: 'carries the amount window; it is screwed down and opened only by the repair man (the real one is locked)', 'lock ring': 'pressed into the lid', 'back panel': 'a screwed cover plate over the works', 'stem collars': 'the guides of the key stems, pressed into the slope', 'note clips': 'spring by a few millimetres when a note is pushed under', 'coin bowls': 'turned into the tray' };
  const drawn = { notes: 'printed paper notes', 'amount tablet': 'printed cards that rise' };
  const v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, ring, opens, fixed, drawn, VALUES,
    sections: [{ name: 'drawer case', box: [[-.206, .012, -.193], [.206, .088, .215]].map(V), eye: V([0, .078, -.03]), parts: ['notes', 'coins', 'coin bowls', 'dividers', 'drawer box', 'drawer front', 'case lining', 'note clips'] }],
    grips: [{ name: 'drawer pull', part: 'register drawer', kind: 'pull', at: v(0, .053, .232) }, { name: 'crank handle', part: 'register crank', kind: 'bar', at: v(.275, .241, -.008) }],
    dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale, run: DIM.RUN * scale }, anchors: { amount: v(0, .54, -.03), keys: v(0, .34, .1), drawer: v(0, .05, .36), rosette: v(-.212, .238, -.092) },
    walk: { for: .9, legs: WALK.legs.map(l => ({ ...l, keys: l.keys.map(k => [k[0], ...k.slice(1, 7).map(q => q * scale), k[7]]) })), at: WALK.at } };
  pose(); return api;
}

// the full-model walk: along the cheek with the rosette, close over the keys, up to the amount, round to the crank, down into the drawer. Keys [t, x, y, z, look x, y, z, fov].
export const WALK = { legs: [{ name: 'round the register', keys: [[0, -.72, .5, .62, 0, .28, .02, 38], [1.6, -.5, .56, .66, 0, .33, .06, 36], [3.2, -.2, .62, .56, 0, .36, .09, 36], [5, .06, .62, .52, .01, .38, .07, 36], [6.6, .2, .68, .5, .02, .46, -.02, 38], [8.2, .56, .56, .42, .16, .36, 0, 40], [9.6, .6, .5, .56, .1, .22, .12, 42], [11, .3, .56, .86, 0, .1, .3, 42], [13, .02, .46, .74, 0, .05, .34, 44]] }],
  at: { 'amount tablet 1': 5.5, 'amount tablet 2': 5.8, 'amount tablet 3': 6.1, 'amount tablet 4': 6.4, 'register lock': 6.9, 'register crank': 8.1, 'register drawer': 10.9 } };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = Object.fromEntries(K.opens.filter(o => !o.name.startsWith('amount')).map(o => [o.name, 0])), out = { open: { ...shut, 'register drawer': 1 } }, rest = { open: shut };
  return stage(ctx, K, { kind: 'counter', views: [
    { pos: [-.22, .80, .98], look: [.0, .40, .05], fov: 34, set: rest }, { pos: [-1.14, .84, 1.0], look: [-.03, .27, .08], fov: 39, set: out }, { pos: [1.34, .72, .36], look: [.04, .29, 0], fov: 37, set: rest },
    { pos: [-.34, .92, 1.14], look: [-.01, .10, .31], fov: 40, set: out }, { pos: [-.80, .46, .42], look: [-.17, .30, 0], fov: 32, set: rest }, { pos: [-.92, .70, -1.08], look: [0, .29, -.02], fov: 38, set: rest }] });
}
