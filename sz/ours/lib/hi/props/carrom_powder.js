// props/carrom_powder.js (Cons & Coins, on the Segment Zero engine): the round TIN OF CARROM POWDER that stands by every board: seamed tin body with a printed label, a press-on lid with a milled rim, under it a sifter
// with holes and the white powder. Our own brand; no real one is shown. Shapes: sz/ours/blender/carrom_powder.py. Units: metres, y = 0 underneath, label to +Z. 7.4 cm across, 10.7 cm high.
//   const K = await build(ctx, { parent, open = 0 }) → { group, set, opens, plain, dims, anchors, walk … }    K.set({ open: { 'powder lid': 0..1 } })   the lid is pulled straight off (6 cm)
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { surfaces } from '../lib/aged.js';
import { unpack } from '../lib/meshpack.js';
import * as MESH from './carrom_powder_mesh.js';
export const DIM = { W: .074, D: .074, H: .1072, LIFT: .06 };

function label() { const W = 2048, H = 800, cv = Lt.canvas(W, H), c = cv.getContext('2d'); c.fillStyle = '#c8261f'; c.fillRect(0, 0, W, H); c.fillStyle = '#f3c33c'; c.fillRect(0, 0, W, 62); c.fillRect(0, H - 62, W, 62); c.fillStyle = '#1d4a35'; c.fillRect(0, 62, W, 14); c.fillRect(0, H - 76, W, 14);
  for (const x of [512, 1536]) { c.save(); c.translate(x, 400); for (let i = 0; i < 28; i++) { c.rotate(Math.PI / 14); c.fillStyle = i % 2 ? 'rgba(243,195,60,.30)' : 'rgba(243,195,60,.10)'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-52, -470); c.lineTo(52, -470); c.fill(); } c.restore(); c.save(); c.beginPath(); c.rect(x - 480, 76, 960, H - 152); c.clip(); c.restore();
    c.fillStyle = '#f7ead0'; c.beginPath(); c.ellipse(x, 372, 372, 190, 0, 0, 7); c.fill(); c.lineWidth = 12; c.strokeStyle = '#1d4a35'; c.stroke(); c.lineWidth = 4; c.beginPath(); c.ellipse(x, 372, 348, 168, 0, 0, 7); c.stroke();
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#1d4a35'; c.font = "900 150px Georgia, serif"; c.fillText('SITARA', x, 352, 600); c.font = "800 52px Arial, sans-serif"; c.fillStyle = '#c8261f'; c.fillText('CARROM POWDER', x, 456, 520); c.font = "800 50px Arial, sans-serif"; c.fillStyle = '#fbe9bd'; c.fillText('SUPER SMOOTH', x, 634, 700); c.font = "700 32px Arial, sans-serif"; c.fillText('NET WT. 70 g', x, 688, 700);
    for (const [dx, col] of [[-262, '#1b1715'], [262, '#f1dcae']]) { c.fillStyle = col; c.strokeStyle = '#1b1715'; c.lineWidth = 5; c.beginPath(); c.arc(x + dx, 372, 40, 0, 7); c.fill(); c.stroke(); c.beginPath(); c.arc(x + dx, 372, 25, 0, 7); c.strokeStyle = col === '#1b1715' ? '#6a5a50' : '#a8854e'; c.stroke(); } Lt.star(c, x, 236, 26); c.fillStyle = '#c8261f'; c.fill(); }
  Lt.mottle(c, 0, 0, W, H, { cell: 90, a: .12, seed: 6 }); const R = Lt.rng(12); for (let i = 0; i < 90; i++) { c.strokeStyle = `rgba(236,226,206,${.10 + R() * .3})`; c.lineWidth = 1 + R() * 2; const x = R() * W, y = R() * H, a = R() * 6.3, l = 10 + R() * 70; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); } const t = Lt.tex(cv); t.anisotropy = 8; return t; }

export async function build(ctx, { parent = null, open = 0, scale = 1 } = {}) {
  await Lt.ready(); const S = await surfaces(ctx), group = new THREE.Group(), inner = new THREE.Group(); group.name = 'carrom powder'; inner.name = 'carrom powder'; inner.scale.setScalar(scale); group.add(inner); if (parent) parent.add(group);
  const P = unpack(MESH, { tin: S.galvanized, lid: S.paint('#f0c23c', { wear: .4, gloss: .7 }), powder: new THREE.MeshStandardMaterial({ color: '#f1eee6', roughness: .95, envMapIntensity: .7 }) }, inner);
  const L = new THREE.Mesh(new THREE.CylinderGeometry(.0343, .0343, .0820, 72, 1, true).translate(0, .0475, 0), S.paper.clone()); L.material.map = label(); L.material.color.set('#e8e4dc'); L.material.normalMap = L.material.roughnessMap = null; L.material.roughness = .38; L.material.aged?.U.uAgMap.value.set(1, 1, 1); L.material.needsUpdate = true; L.rotation.y = Math.PI / 2; L.name = 'printed label'; L.castShadow = L.receiveShadow = true; inner.add(L);
  const lid = P.nodes['powder lid'], y0 = lid.position.y, state = { 'powder lid': open }, set = (q = {}) => { if (q.open?.['powder lid'] != null) state['powder lid'] = Math.max(0, Math.min(1, q.open['powder lid'])); lid.position.y = y0 + DIM.LIFT * state['powder lid']; return api; }, v = (...a) => new THREE.Vector3(...a).multiplyScalar(scale);
  const api = { group, set, state, sections: [], plain: 'one thing: a tin of powder, no rooms', fixed: { sifter: 'pressed into the neck of the tin' }, drawn: { 'printed label': 'print on the tin', sifter: 'a thin tin plate, its holes are real' }, grips: [], dims: { W: DIM.W * scale, D: DIM.D * scale, H: DIM.H * scale }, anchors: { top: v(0, DIM.H, 0), middle: v(0, .05, 0) },
    opens: [{ name: 'powder lid', part: 'powder lid', kind: 'push', motion: 'pulled off', limits: { m: [0, DIM.LIFT * scale] }, source: 'A', axis: [0, 1, 0], set: k => set({ open: { 'powder lid': k } }) }],
    walk: { for: .9, legs: [{ name: 'round the tin', keys: [[0, -.14, .15, .20, 0, .06, 0, 36], [2, 0, .17, .24, 0, .08, 0, 36], [4, .12, .24, .16, 0, .10, 0, 36]].map(k => [k[0], ...k.slice(1, 7).map(a => a * scale), k[7]]) }], at: { 'powder lid': 2.4 } } };
  set(); return api;
}
export async function demo(ctx) { const { stage } = await import('../lib/stage.js'), K = await build(ctx, { parent: ctx.scene }); return stage(ctx, K, { kind: 'counter', views: [{ pos: [-.10, .14, .26], look: [0, .052, 0], fov: 34, set: { open: { 'powder lid': 0 } } }, { pos: [.09, .22, .17], look: [0, .10, 0], fov: 36, set: { open: { 'powder lid': 1 } } }] }); }
