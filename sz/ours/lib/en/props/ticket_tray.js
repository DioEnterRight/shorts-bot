// props/ticket_tray.js (Cons & Coins, on the Segment Zero engine): the clerk's TICKET TRAY: a low open wooden tray with a squared stack of card tickets (Edmondson size) that
// gets lower as tickets are sold. Facts and what is assumed: sz/ours/models/proof/ticket_tray/rounds.md (the open tray itself is assumed).
// Units: metres, y = 0 is the counter, the stack in the middle, the low end at +X.
//   const O = build(ctx, { scale = 1, n = 60, parent }) → { group, set, dims }
//   O.set({ n })  how many cards are left, 1..60
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { K, mesh, paint, sheet, specks, rig } from './desk_kit.js';
import { face, L, W, T } from './card_ticket.js';

const { G } = M;
export function build(ctx, { scale = 1, n = 60, parent = null } = {}) {
  const { group, inner } = rig('ticket_stack', scale, parent);
  const wood = new THREE.MeshPhysicalMaterial({ map: sheet(256, 256, (c, w, h) => { c.fillStyle = '#6f4a31'; c.fillRect(0, 0, w, h); for (let i = 0; i < 80; i++) { c.strokeStyle = `rgba(36,18,8,${.14 + .22 * ((i * 3) % 7) / 7})`; c.lineWidth = 1 + (i % 3); c.beginPath(); for (let x = 0; x <= w; x += 16) c.lineTo(x, i * 3.3 + 4 * Math.sin(x / 47 + i)); c.stroke(); } specks(c, w, h, 700, 'rgba(230,190,140,.16)', 2, 7); }), roughness: .46, clearcoat: .35, clearcoatRoughness: .3 });
  const brass = M.brass(.34), tw = L + .012, td = W + .012, wall = .005;
  const tray = (w, h, d, x, y, z, r = .0014) => inner.add(mesh(G.rbox(w, h, d, r), wood, 'stack box', x, y, z));
  tray(tw, .005, td, 0, .0025, 0);
  for (const s of [-1, 1]) tray(tw, .014, wall, 0, .011, s * (td - wall) / 2);
  tray(wall, .014, td - 2 * wall, -(tw - wall) / 2, .011, 0);
  tray(wall * .8, .004, td - 2 * wall, (tw - wall * .8) / 2, .006, 0, .001);      // the low end: a thumb slides the top card off over it
  // brass corner caps with their pins
  for (const x of [-1, 1]) for (const z of [-1, 1]) { inner.add(mesh(G.rbox(.008, .0008, .0042, .0003), brass, 'box corner', x * (tw / 2 - .0042), .0184, z * (td - wall) / 2)); inner.add(mesh(G.lathe([[0, 0], [.0008, 0], [.0006, .0004], [0, .0005]], 10), brass, 'box corner', x * (tw / 2 - .0042), .01875, z * (td - wall) / 2)); }
  // the cards: handfuls of four, each a hair out of line with the one under it, their sides the card edges as fine lines; two loose cards on top
  const sides = paint(128, 128, (c, w, h) => { c.fillStyle = '#e4cf98'; c.fillRect(0, 0, w, h); for (let y = 0, i = 0; y < h; y += 32, i++) { c.fillStyle = `rgba(110,82,34,${.4 + .1 * (i % 3)})`; c.fillRect(0, y, w, 6); c.fillStyle = 'rgba(255,246,214,.4)'; c.fillRect(0, y + 10, w, 4); } });
  const by = [1, 2, 3, 4].map(c => { const m = sides.clone(), t = sides.map.clone(); t.repeat.set(1, c / 4); t.needsUpdate = true; m.map = t; return m; });      // the edge lines of a handful of c cards
  const top = new THREE.MeshStandardMaterial({ map: face('ONE PASSAGE'), roughness: .76, envMapIntensity: .55 }), edge = M.matte('#d9c28a', .85);
  const faces = c => [by[c - 1], by[c - 1], edge, by[c - 1], by[c - 1], by[c - 1]];
  const block = Array.from({ length: 15 }, (_, i) => { const m = mesh(new THREE.BoxGeometry(L, 1, W), faces(4), 'ticket stack', .00025 * Math.sin(i * 7.7), 0, .0002 * Math.sin(i * 4.3 + 1)); m.rotation.y = .005 * Math.sin(i * 5.9); inner.add(m); return m; });
  const loose = [[.0006, -.00025, .022], [-.0004, .0002, -.035]].map(([x, z, a], i) => { const m = mesh(new THREE.BoxGeometry(L, T, W), [edge, edge, top, edge, edge, edge], 'ticket ' + (i + 1), x, 0, z); m.rotation.y = a; inner.add(m); return m; });
  const set = ({ n } = {}) => { if (n == null) return api; const k = Math.max(1, Math.min(60, Math.round(n))), solid = Math.max(0, k - 2);
    block.forEach((m, i) => { const c = Math.min(4, solid - 4 * i); m.visible = c > 0; if (c > 0) { m.material = faces(c); m.scale.y = c * T; m.position.y = .005 + (4 * i + c / 2) * T; } });
    loose.forEach((m, i) => { m.visible = k > i; m.position.y = .005 + (solid + i + .5) * T; }); return api; };
  group.userData.set = set;
  const api = { group, set, opens: [], sections: [], plain: 'an open tray of cards: one thing, no rooms, nothing on it opens', fixed: {}, drawn: {}, grips: [], dims: { w: tw * scale, d: td * scale, h: (.005 + 60 * T) * scale } };
  return set({ n });
}

// for the film: the Group itself; userData.set({ n })
export const ticketStack = (ctx, n = 60) => build(ctx, { scale: K, n }).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.19, .14, .23], look: [0, .026, 0], fov: 30, set: { n: 60 } }, { pos: [.26, .09, .027], look: [0, .026, 0], fov: 30, set: { n: 60 } },
    { pos: [-.055, .20, .205], look: [0, .02, 0], fov: 30, set: { n: 26 } }, { pos: [.15, .115, .175], look: [0, .012, 0], fov: 30, set: { n: 5 } }] });
}
