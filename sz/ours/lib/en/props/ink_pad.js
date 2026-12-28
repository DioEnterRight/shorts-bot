// props/ink_pad.js (Cons & Coins, on the Segment Zero engine): a tin INK PAD of the 1890s: a shallow sheet-metal case with its edge turned in over a cloth-covered felt pad, and a sheet-metal
// cover on a hinge at the back (US patent 424,424 of 1890: hinged sheet-metal cover, felt under muslin; US patent 676,752 tells of the earlier metal cases with edges crimped inward).
// Facts and what is assumed: sz/ours/models/proof/ink_pad/rounds.md.
// Units: metres, y = 0 is the counter, the hinge at -Z. 73 mm over the cover, shut 17 mm high.
//   const O = build(ctx, { scale = 1, lid = 1, parent }) → { group, set, opens, walk, dims }
//   O.set({ lid: 0..1 })  0 shut, 1 open (the cover stands up behind, 109 degrees); O.set({ open: { 'ink pad lid': k } }) the same
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { K, mesh, paint, sheet, specks, rig } from './desk_kit.js';

const { G } = M, RAD = Math.PI / 180;
export const OPEN = 109, HY = .0125, HZ = -.0242;

export function build(ctx, { scale = 1, lid = 1, parent = null } = {}) {
  const { group, inner } = rig('ink pad', scale, parent);
  const japan = new THREE.MeshPhysicalMaterial({ color: '#1f2b45', metalness: .35, roughness: .34, clearcoat: .7, clearcoatRoughness: .18 });
  const tin = new THREE.MeshStandardMaterial({ map: sheet(256, 180, (c, w, h) => { c.fillStyle = '#aab0b2'; c.fillRect(0, 0, w, h); specks(c, w, h, 1500, 'rgba(70,76,82,.22)', 2, 13); specks(c, w, h, 500, 'rgba(235,240,240,.3)', 3, 5); }), metalness: .85, roughness: .38 });
  const gilt = M.brass(.3);
  const box = (to, w, h, d, m, name, x, y, z, r = .0004) => to.add(mesh(G.rbox(w, h, d, r), m, name, x, y, z));
  // the case: floor, four walls, the edge turned in over the pad
  box(inner, .070, .0015, .045, japan, 'pad case', 0, .00075, 0);
  for (const s of [-1, 1]) { box(inner, .070, .012, .001, japan, 'pad case', 0, .006, s * .022); box(inner, .001, .012, .043, japan, 'pad case', s * .0345, .006, 0);
    box(inner, .068, .0008, .0055, tin, 'pad crimp', 0, .012, s * .01925, .0003); box(inner, .0055, .0008, .033, tin, 'pad crimp', s * .03125, .012, 0, .0003); }
  inner.add(mesh(new THREE.BoxGeometry(.056, .0095, .032), M.matte('#b9a98a', .95), 'pad filling', 0, .0062, 0));
  // the pad: felt under muslin, soaked violet, darker and glossier where the stamp has come down
  const cloth = paint(640, 390, (c, w, h) => { c.fillStyle = '#4a2a6c'; c.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 5) { c.fillStyle = 'rgba(20,4,40,.28)'; c.fillRect(0, y, w, 2); } for (let x = 0; x < w; x += 5) { c.fillStyle = 'rgba(160,120,200,.13)'; c.fillRect(x, 0, 2, h); }
    for (let i = 0; i < 26; i++) { const x = w * .5 + Math.sin(i * 7.1) * w * .2, y = h * .5 + Math.sin(i * 3.7) * h * .18; const g = c.createRadialGradient(x, y, 4, x, y, 70); g.addColorStop(0, 'rgba(26,6,52,.22)'); g.addColorStop(1, 'rgba(26,6,52,0)'); c.fillStyle = g; c.fillRect(x - 70, y - 70, 140, 140); } specks(c, w, h, 1300, 'rgba(200,170,230,.18)', 2, 17); }, { roughness: .72 });
  inner.add(mesh(G.rbox(.057, .0035, .033, .0015), cloth, 'ink felt', 0, .01275, 0));
  // the case's two hinge barrels
  const barrel = (to, x, y, z, len, name) => to.add(mesh(new THREE.CylinderGeometry(.0016, .0016, len, 16).rotateZ(Math.PI / 2), japan, name, x, y, z));
  for (const x of [-.027, 0, .027]) barrel(inner, x, HY, HZ, .008, 'hinge');
  inner.add(mesh(new THREE.CylinderGeometry(.0006, .0006, .066, 10).rotateZ(Math.PI / 2), tin, 'hinge pin', 0, HY, HZ));
  // the cover: origin on the hinge, drawn forward from it
  const cover = new THREE.Group(); cover.name = 'ink pad lid'; cover.position.set(0, HY, HZ); inner.add(cover);
  // the cover's inside: bare tin, scratched
  const inside = paint(512, 340, (c, w, h) => { c.fillStyle = '#596066'; c.fillRect(0, 0, w, h); specks(c, w, h, 2200, 'rgba(30,34,40,.22)', 2, 41); for (let i = 0; i < 90; i++) { const x = (Math.sin(i * 9.7) * .5 + .5) * w, y = (Math.sin(i * 5.3) * .5 + .5) * h, a = .25 * Math.sin(i * 2.1), l = 8 + (i % 7) * 6; c.strokeStyle = i % 3 ? 'rgba(200,208,212,.22)' : 'rgba(24,28,32,.25)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(a), y + l * Math.sin(a)); c.stroke(); } }, { metalness: .75, roughness: .56 });
  cover.add(mesh(new THREE.BoxGeometry(.0728, .0008, .0478), [japan, japan, japan, inside, japan, japan], 'lid', 0, .0039, .0241));
  cover.children[0].receiveShadow = false;      // (the skirts' own shadow on so shallow a lining draws as a speckled band)
  box(cover, .0728, .0093, .0008, japan, 'lid', 0, -.00035, .0476);                                  // the front skirt
  for (const s of [-1, 1]) box(cover, .0008, .0093, .046, japan, 'lid', s * .036, -.00035, .0249);   // the side skirts
  box(cover, .0728, .0043, .0008, japan, 'lid', 0, .00215, .0006);
  for (const x of [-.0135, .0135]) barrel(cover, x, 0, 0, .019, 'lid');
  // rolled edges and two gilt lines on the cover
  const roll = pts => cover.add(mesh(G.tube(pts, .0006, 8, false, 0), japan, 'lid'));
  roll([[-.036, .0041, .001], [-.036, .0041, .0476], [.036, .0041, .0476], [.036, .0041, .001]].flatMap((p, i, a) => i < a.length - 1 ? [p, ...[.02, .5, .98].map(u => p.map((v, j) => v + (a[i + 1][j] - v) * u))] : [p]));
  for (const k of [0, 1]) { const x = .030 - k * .003, z0 = .006 + k * .0025, z1 = .043 - k * .0025; for (const z of [z0, z1]) cover.add(mesh(new THREE.BoxGeometry(2 * x, .00012, .0005), gilt, 'lid', 0, .00436, z)); for (const sx of [-x, x]) cover.add(mesh(new THREE.BoxGeometry(.0005, .00012, z1 - z0), gilt, 'lid', sx, .00436, (z0 + z1) / 2)); }

  const st = { lid, open: {} }, clamp = v => Math.max(0, Math.min(1, v));
  for (const c of cover.children) if (c.geometry.type !== 'CylinderGeometry') c.position.z += .0007;   // the hinge stands back clear of the case; the shut cover stays over the pad
  const pose = () => { cover.rotation.x = -OPEN * RAD * clamp(st.open['ink pad lid'] ?? st.lid); };
  const set = (p = {}) => { if (p.lid != null) { st.lid = p.lid; delete st.open['ink pad lid']; } if (p.open) Object.assign(st.open, p.open); pose(); return api; };
  const V = p => p.map(v => v * scale);
  const opens = [{ name: 'ink pad lid', part: 'ink pad lid', kind: 'hinge', motion: 'flip', limits: { deg: [0, OPEN] }, source: 'A', axis: [-1, 0, 0], set: k => set({ open: { 'ink pad lid': k } }),
    outline: [[-.035, .0155, .0225], [.035, .0155, .0225], [.035, .0155, -.0225], [-.035, .0155, -.0225]].map(V), eye: V([0, .20, .10]), inside: ['ink felt', 'pad crimp'] }];
  // the walk: in from the front right as the cover lifts, then round to the left and close over the pad
  const k = (t, p, l, fov) => [t, ...V(p), ...V(l), fov];
  const walk = { for: 1.2, at: { 'ink pad lid': 1.4 }, legs: [{ name: 'round the pad', keys: [k(0, [.15, .09, .19], [0, .012, 0], 30), k(2.6, [.04, .12, .21], [0, .025, -.008], 30), k(4.6, [-.14, .10, .14], [0, .022, -.008], 30), k(6.4, [-.06, .13, .10], [0, .014, 0], 28)] }] };
  const api = { group, set, opens, walk, sections: [], plain: 'a counter thing: a shallow tin with a cover, no rooms', fixed: {}, drawn: {}, grips: [], dims: { w: .0728 * scale, d: .0479 * scale, h: .0168 * scale } };
  pose(); return api;
}

// for the film: the Group itself, its cover standing open
export const inkPad = ctx => build(ctx, { scale: K }).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.14, .11, .18], look: [0, .02, -.008], fov: 30, set: { lid: 1 } }, { pos: [-.12, .07, .17], look: [0, .012, 0], fov: 30, set: { lid: 0 } },
    { pos: [.23, .05, .01], look: [0, .022, -.01], fov: 28, set: { lid: .55 } }, { pos: [.02, .19, .12], look: [0, .012, -.006], fov: 30, set: { lid: 1 } }] });
}
