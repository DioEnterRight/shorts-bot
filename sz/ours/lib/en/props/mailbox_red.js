// props/mailbox_red.js (Cons & Coins, on the Segment Zero engine): a US post-mounted STREET LETTER BOX of the round-top kind (Style B, 1912): pull-down lid, collection door with a card frame, the letters inside, an iron post. Coach red
// as ordered in spring 1913; paint: 'green' = the green of 1905-1955. Shapes: sz/ours/blender/mailbox_red.py. Facts: sz/ours/models/proof/mailbox_red/rounds.md. Takes the place of blend/mailbox_red. No maker's name is drawn.
// Units: metres, y = 0 the pavement, +Z = the front (lid and door). .394 x 1.52 x .24.
//   const K = await build(ctx, { parent, scale = 1, paint = 'red' }) → { group, set, opens, dims, grips, anchors, walk }
//   K.set({ lid: 0..1 (pulled down), door: 0..1 (open), letters: true|false })
import * as THREE from 'three';
import * as MESH from './mailbox_red_mesh.js';
import { kit, own, painted, used, thing } from './hand_kit.js';

export const DIM = { LID: 66, DOOR: 110 };
const Y0 = .91, F = .114, B = -.1185, ZC = (F + B) / 2, R = (F - B) / 2, YS = Y0 + .61 - R;
// enamel paint: the colour, its own uneven fading, scratches and chips down to iron; a repeat every .5 m, its edges run on
const coat = (base, lo, hi) => painted(1024, 1024, (c, w, h, R) => { c.fillStyle = base; c.fillRect(0, 0, w, h);
  const each = (n, f) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, a = R(), b = R(), q = R(); for (const dx of [0, w, -w]) for (const dy of [0, h, -h]) { const X = x + dx, Y = y + dy; if (X > -240 && X < w + 240 && Y > -240 && Y < h + 240) f(X, Y, a, b, q); } } };
  each(80, (x, y, a, b, q) => { const r = 40 + a * 190, col = q < .55 ? lo : hi, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${.08 + b * .16})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); });
  each(200, (x, y, a, b, q) => { const l = 6 + a * a * 70, t = b * 6.3; c.strokeStyle = q < .6 ? `rgba(40,16,12,${.1 + b * .25})` : `rgba(232,200,180,${.08 + a * .22})`; c.lineWidth = .7 + b; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(t) * l, y + Math.sin(t) * l); c.stroke(); });
  each(90, (x, y, a, b, q) => { const r = 1 + a * a * 7; c.fillStyle = q < .7 ? `rgba(54,36,30,${.45 + b * .4})` : `rgba(150,96,60,${.45 + b * .4})`; c.beginPath(); c.ellipse(x, y, r * 1.5, r, b * 3, 0, 7); c.fill(); }); }, { repeat: [2, 2], seed: 41 });
// an envelope: paper, the flap's edge or an address in ink, a stamp, a postmark
const letter = i => painted(512, 320, (c, w, h, R) => { c.fillStyle = ['#e8dfc6', '#d8cbaa', '#eee9da'][i]; c.fillRect(0, 0, w, h); used(c, w, h, R, { stains: 8, stain: '150,116,70', a: .10, scratches: 20 });
  c.strokeStyle = 'rgba(46,40,58,.75)'; c.lineWidth = 3; for (let l = 0; l < 3; l++) { let x = 130 + l * 34; const y = 150 + l * 40; c.beginPath(); c.moveTo(x, y); while (x < 370 + l * 24) { const s = 8 + R() * 14; c.quadraticCurveTo(x + s * .4, y - 6 - R() * 14, x + s, y - R() * 3); x += s; } c.stroke(); }
  c.fillStyle = ['#8f3b32', '#2f5573', '#8f3b32'][i]; c.fillRect(w - 96, 22, 66, 80); c.strokeStyle = '#e8dfc6'; c.lineWidth = 6; c.setLineDash([5, 6]); c.strokeRect(w - 96, 22, 66, 80); c.setLineDash([]);
  c.strokeStyle = 'rgba(30,26,30,.5)'; c.lineWidth = 3; c.beginPath(); c.arc(w - 140, 70, 44, 0, 7); c.stroke(); for (let l = 0; l < 4; l++) { c.beginPath(); c.moveTo(w - 100, 44 + l * 16); c.bezierCurveTo(w - 70, 34 + l * 16, w - 50, 56 + l * 16, w - 16, 44 + l * 16); c.stroke(); } }, { seed: 7 + i });
const card = () => painted(560, 360, (c, w, h, R) => { c.fillStyle = '#e6dcc0'; c.fillRect(0, 0, w, h); c.fillStyle = '#2a2420'; c.textAlign = 'center'; c.font = 'bold 50px Georgia, serif'; c.fillText('COLLECTIONS', w / 2, 64); c.fillRect(60, 82, w - 120, 4);
  c.font = '42px Georgia, serif'; [['WEEK DAYS', '7·30  11·00  3·00  6·00'], ['SUNDAYS', '4·00']].forEach(([a, b], i) => { c.fillText(a, w / 2, 140 + i * 108); c.fillText(b, w / 2, 190 + i * 108); }); used(c, w, h, R, { stains: 14, stain: '130,96,50', a: .12, scratches: 30 }); }, { seed: 19 });

export async function build(ctx, { parent = null, scale = 1, paint = 'red' } = {}) {
  const S = await kit(ctx), red = paint !== 'green';
  const enamel = (col, lo, hi) => own(S.enamel_black, { roughness: .48, clearcoat: .55, clearcoatRoughness: .24, envMapIntensity: .8, age: { uAgK: [.55, .55, .6, 1] } }, coat(col, lo, hi));
  const body = red ? enamel('#7c2a1f', '48,12,9', '158,78,52') : enamel('#3c4a33', '22,30,18', '116,126,86');
  const gilt = new THREE.MeshStandardMaterial({ color: red ? '#c79a45' : '#d9d0ae', roughness: .38, metalness: red ? .75 : .1, envMapIntensity: 1.1 });
  const envelope = i => own(S.paper, {}, letter(i));
  const mats = { paint: body, post: body, gilt, iron: own(S.iron, { color: '#4a423c' }), brass: S.brass, liner: own(S.galvanized, { color: '#a59d90', envMapIntensity: 1.3 }), slot: S.slot, card: own(S.paper, {}, card()), letter0: envelope(0), letter1: envelope(1), letter2: envelope(2) };
  const P = (x, y, z) => [x, y, z], a = 61 * Math.PI / 180, b = 56 * Math.PI / 180;
  const inner = ['chute floor', 'letters 1', 'letters 2', 'letters 3', 'back plate', 'side plate L', 'side plate R', 'guard plate', 'bottom plate'];
  let box = null;
  const K = thing('mailbox', { MESH, mats, parent, scale, state: { letters: true }, plain: 'one small box on a post: no rooms',
    moves: [
      { name: 'letter lid', key: 'lid', deg: DIM.LID, axis: [1, 0, 0], kind: 'hinge', min: 60, motion: 'pulled down by its bar', source: 'USPS Historian: a lid near the top that pulls down; travel A',
        outline: [P(-.1783, YS + .004, F), P(.1777, YS + .004, F), P(.1777, YS + R * Math.sin(a), ZC + R * Math.cos(a)), P(-.1783, YS + R * Math.sin(a), ZC + R * Math.cos(a))], eye: P(0, YS + .36, .52), inside: inner },
      { name: 'collection door', key: 'door', deg: DIM.DOOR, axis: [0, -1, 0], kind: 'hinge', min: 90, motion: 'swung open on its left side with the carrier\'s key', source: 'A (a collection door with an inside lock: USPS Historian)',
        outline: [P(-.150, Y0 + .035, F), P(.150, Y0 + .035, F), P(.150, Y0 + .270, F), P(-.150, Y0 + .270, F)], eye: P(0, Y0 + .36, .70), inside: inner }],
    after: st => { if (box) for (const i of [1, 2, 3]) box.traverse(m => { if (m.name === `letters ${i}`) m.visible = !!st.letters; }); },
    drawn: { 'collection card': 'a printed card behind the frame' }, fixed: { flange: 'bolted to the pavement' },
    grips: [{ name: 'lid bar', part: 'letter lid', kind: 'bar', at: new THREE.Vector3(0, YS + (R + .017) * Math.sin(b), ZC + (R + .017) * Math.cos(b)) }, { name: 'door lock', part: 'collection door', kind: 'knob', at: new THREE.Vector3(0, Y0 + .228, F + .013) }],
    anchors: { slot: [0, YS + .06, F], door: [0, Y0 + .15, F], top: [0, 1.52, ZC] },
    walk: { legs: [{ name: 'round the box', keys: [[0, .55, 1.62, 1.55, 0, 1.10, 0, 36], [2.5, .30, 1.80, .95, 0, 1.40, 0, 34], [5.5, .18, 1.86, .72, 0, 1.38, 0, 34], [7.5, .42, 1.42, .95, 0, 1.08, 0, 34], [10.5, .10, 1.30, .86, -.02, 1.05, 0, 34], [12.5, -1.05, 1.45, .55, 0, 1.15, 0, 36], [14.5, -.95, 1.55, -.85, 0, .95, 0, 40], [16.5, 1.05, 1.5, -.55, 0, .95, 0, 40], [18.5, 1.25, 1.55, 1.2, 0, .95, 0, 40]] }], at: { 'letter lid': 3.6, 'collection door': 8.4 } } });
  box = K.inner; K.set({});
  return K;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene });
  const shut = { 'letter lid': 0, 'collection door': 0 };
  return stage(ctx, K, { kind: 'street', views: [
    { pos: [1.05, 1.62, 2.35], look: [0, .80, 0], fov: 38, set: { open: shut } }, { pos: [.62, 1.98, 1.42], look: [0, 1.34, 0], fov: 34, set: { open: { ...shut, 'letter lid': 1 } } },
    { pos: [.55, 1.45, 1.30], look: [-.05, 1.10, .03], fov: 36, set: { open: { ...shut, 'collection door': 1 } } }, { pos: [-1.55, 1.50, .95], look: [0, 1.02, 0], fov: 36, set: { open: shut } }] });
}
