// props/card_ticket.js (Cons & Coins, on the Segment Zero engine): a CARD RAILWAY TICKET of the Edmondson size, 57.2 x 31 x 0.79 mm: buff card, a red band, printed lines, a serial number at
// each end, and the violet mark of a hand stamp that can appear. Facts and what is assumed: sz/ours/models/proof/card_ticket/rounds.md.
// Units: metres, lying flat. ORIGIN = the held end (the middle of the card's thickness, 8.6 mm in from the left end); the card runs along +X. Grip 'handle': the end a finger and thumb pinch.
//   const O = build(ctx, { scale = 1.4, word = 'ONE PASSAGE', mark = 0, parent }) → { group, set, grips, dims }
//   O.set({ mark: 0 | 1 })  the stamp's violet mark
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { K, mesh, sheet, specks, rig } from './desk_kit.js';

export const L = .0572, W = .031, T = .00079, HOLD = .0086, OUT = .014;   // OUT: the held end lies out at the mitten's fingertips, so most of the card shows past the fist
export const TICKET = { w: L * K, d: W * K, h: T * K };

// the card's printed face; the tray (props/ticket_tray.js) keeps its own blank backs
export const face = word => sheet(572, 310, (c, w, h) => {
  c.fillStyle = '#e8d5a0'; c.fillRect(0, 0, w, h); specks(c, w, h, 2400, 'rgba(110,80,30,.10)', 2, 3); specks(c, w, h, 900, 'rgba(255,248,220,.22)', 3, 11);
  c.strokeStyle = '#5a3a20'; c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28);
  c.fillStyle = '#b8343a'; c.fillRect(14, h * .40, w - 28, h * .22);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillStyle = '#f7ecd0'; c.font = '700 46px Georgia, serif'; c.fillText(word, w / 2, h * .515, w - 230);
  c.fillStyle = '#2e2016'; c.font = '700 30px Georgia, serif'; c.fillText('RAILROAD TICKET', w / 2, h * .19, w - 200);
  c.font = '400 24px Georgia, serif'; c.fillText('Good for one passage', w * .34, h * .73, w * .52); c.fillText('Not transferable', w * .34, h * .85, w * .52);      // (the lower right is left clear for the stamp)
  c.font = '700 28px Georgia, serif'; for (const x of [70, w - 70]) { c.save(); c.translate(x, h * .22); c.fillText('0417', 0, 0, 90); c.restore(); }
});

export function build(ctx, { scale = K, word = 'ONE PASSAGE', mark = 0, parent = null } = {}) {
  const { group, inner } = rig('ticket', scale, parent);
  const edge = M.matte('#d9c28a', .85), back = new THREE.MeshStandardMaterial({ map: sheet(256, 140, (c, w, h) => { c.fillStyle = '#dfca94'; c.fillRect(0, 0, w, h); specks(c, w, h, 900, 'rgba(110,80,30,.12)', 2, 21); }), roughness: .82, envMapIntensity: .55 });
  const map = face(word);
  // one card in two meshes, the held end and the rest, each with its share of the print
  const piece = (name, x0, x1) => { const t = map.clone(); t.repeat.set((x1 - x0) / L, 1); t.offset.set((x0 + HOLD) / L, 0); t.needsUpdate = true;
    const top = new THREE.MeshStandardMaterial({ map: t, roughness: .76, envMapIntensity: .55 });
    inner.add(mesh(new THREE.BoxGeometry(x1 - x0, T, W), [edge, edge, top, back, edge, edge], name, (x0 + x1) / 2, 0, 0)); };
  piece('handle', -HOLD, HOLD); piece('ticket body', HOLD, L - HOLD);      // (no mesh is named 'card' or 'tray': tools/stagecheck.mjs takes those words for soft, see-through things)
  const ink = new THREE.MeshStandardMaterial({ map: sheet(256, 180, (c, w, h) => { c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(92,48,138,.88)'; c.lineWidth = 12; c.beginPath(); c.ellipse(w / 2, h / 2, w / 2 - 14, h / 2 - 14, 0, 0, 7); c.stroke(); c.fillStyle = 'rgba(92,48,138,.85)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 38px Georgia, serif'; c.fillText('TICKET', w / 2, h * .38); c.fillText('OFFICE', w / 2, h * .64); c.globalCompositeOperation = 'destination-out'; specks(c, w, h, 700, 'rgba(0,0,0,.6)', 4, 31); }), transparent: true, depthWrite: false, roughness: .9, opacity: 0 });
  const mk = mesh(new THREE.PlaneGeometry(.0172, .0121).rotateX(-Math.PI / 2), ink, 'ticket mark', -HOLD + .815 * L, T / 2 + .00002, .275 * W); mk.castShadow = false; inner.add(mk);
  for (const c of inner.children) c.position.x += OUT;
  const set = ({ mark } = {}) => { if (mark != null) ink.opacity = mark > .5 ? 1 : 0; return api; };
  group.userData.set = set;
  const api = { group, set, opens: [], sections: [], plain: 'a card ticket: one thing, no rooms, nothing on it opens', fixed: { handle: 'the held end of the card, one piece with the rest of it' }, drawn: { 'ticket mark': 'violet stamp ink on the card' },
    grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], dims: { w: L * scale, d: W * scale, h: T * scale, hold: HOLD * scale } };
  return set({ mark });
}

// for the film: the card as its ticket_desk.js gave it, origin in the middle of its bottom face; userData.set({ mark })
export const ticket = ctx => { const O = build(ctx, { word: 'ROUND TRIP' }); O.group.children[0].position.set(-(L / 2 - HOLD + OUT) * K, T / 2 * K, 0); return O.group; };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene }), m = (L / 2 - HOLD + OUT) * K;
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [m, .27, .22], look: [m, 0, 0], fov: 30, set: { mark: 0 } }, { pos: [m - .11, .16, .31], look: [m, 0, 0], fov: 30, set: { mark: 1 } },
    { pos: [m, .38, .025], look: [m, 0, 0], fov: 28, set: { mark: 1 } }, { pos: [m + .24, .19, .16], look: [m, 0, 0], fov: 30, set: { mark: 1 } }] });
}
