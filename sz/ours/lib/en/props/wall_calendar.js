// props/wall_calendar.js (Cons & Coins, on the Segment Zero engine): a railroad's printed WALL CALENDAR of the 1890s: a stiff sheet with a lithograph of a passenger train over the month, and
// at its foot a pad of day leaves that are torn off one by one. Facts and what is assumed: sz/ours/models/proof/wall_calendar/rounds.md (the day pad on a month sheet is assumed).
// Units: metres, 0.42 wide, 0.54 high. ORIGIN = the middle of the bottom edge, on the wall; the print faces +Z.
//   const O = build(ctx, { scale = 1, year = 1896, month = 9, ring = 0, leaves = [14, 15, 16], parent }) → { group, set, opens, walk, leaves, dims }
//   O.set({ day })  the day showing on the pad (the leaves before it are torn off); O.set({ open: { 'day leaf': k } }) the top leaf lifted over its binding
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mesh, paint, sheet, specks, rig } from './desk_kit.js';

const { G } = M, RAD = Math.PI / 180;
export const CAL = { w: .42, h: .54, pad: { w: .2, h: .15, y: .1 } };
export const LIFT = 150;
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];

// the lithograph: sky, far hills, an engine with its tender and two coaches on an embankment
const picture = (c, x, y, w, h) => { c.save(); c.translate(x, y); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  const sky = c.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#7fa3b4'); sky.addColorStop(.7, '#ecd9ab'); c.fillStyle = sky; c.fillRect(0, 0, w, h);
  const hill = (base, amp, col, ph) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= w; i += 12) c.lineTo(i, base - amp * (Math.sin(i / 83 + ph) + .5 * Math.sin(i / 31 + 2 * ph))); c.lineTo(w, h); c.fill(); };
  hill(h * .60, 14, '#8b9a86', 1); hill(h * .70, 10, '#6f7c4e', 3);
  c.fillStyle = '#8a6a44'; c.fillRect(0, h * .84, w, h * .16); c.fillStyle = '#3a2a1c'; c.fillRect(0, h * .83, w, 3); for (let i = 0; i < w; i += 14) c.fillRect(i, h * .845, 7, 4);
  const Y = h * .80, box = (px, py, bw, bh, col) => { c.fillStyle = col; c.fillRect(px, py, bw, bh); }, wheel = (px, r) => { c.fillStyle = '#20181a'; c.beginPath(); c.arc(px, Y + 8 - r, r, 0, 7); c.fill(); c.strokeStyle = '#c9a25a'; c.lineWidth = 1.6; c.beginPath(); c.arc(px, Y + 8 - r, r * .55, 0, 7); c.moveTo(px - r, Y + 8 - r); c.lineTo(px + r, Y + 8 - r); c.stroke(); };
  for (const px of [24, 142]) { box(px, Y - 46, 108, 40, '#7a2420'); box(px - 3, Y - 52, 114, 7, '#2a1c18'); for (let i = 0; i < 7; i++) box(px + 9 + i * 14, Y - 38, 9, 14, '#f0dfae'); box(px, Y - 14, 108, 3, '#d8aa4a'); wheel(px + 18, 9); wheel(px + 38, 9); wheel(px + 72, 9); wheel(px + 92, 9); }
  box(262, Y - 34, 52, 28, '#1f3a2a'); box(262, Y - 38, 52, 5, '#181214'); wheel(276, 9); wheel(300, 9);
  box(322, Y - 48, 40, 42, '#1f3a2a'); box(318, Y - 54, 50, 7, '#181214'); box(330, Y - 42, 22, 15, '#f0dfae'); box(362, Y - 34, 72, 22, '#24303a'); box(412, Y - 54, 14, 22, '#181214'); c.fillStyle = '#181214'; c.beginPath(); c.moveTo(406, Y - 62); c.lineTo(432, Y - 62); c.lineTo(425, Y - 52); c.lineTo(413, Y - 52); c.fill(); box(378, Y - 42, 12, 9, '#c9a25a');
  c.fillStyle = '#181214'; c.beginPath(); c.moveTo(434, Y - 14); c.lineTo(462, Y + 6); c.lineTo(434, Y + 6); c.fill(); wheel(344, 14); wheel(380, 14); wheel(414, 8); wheel(430, 8);
  c.fillStyle = 'rgba(248,244,232,.86)'; for (let i = 0; i < 11; i++) { c.beginPath(); c.arc(418 - i * 27, Y - 70 - i * 4.5 - 6 * Math.sin(i * 1.7), 9 + i * 1.7, 0, 7); c.fill(); }
  specks(c, w, h, 1600, 'rgba(90,60,30,.10)', 2, 51); c.restore(); };

export function build(ctx, { scale = 1, year = 1896, month = 9, ring = 0, leaves = [14, 15, 16], parent = null } = {}) {
  const { group, inner } = rig('calendar', scale, parent);
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay(), days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const front = paint(882, 1134, (c, w, h) => {
    c.fillStyle = '#efe4c4'; c.fillRect(0, 0, w, h); specks(c, w, h, 6000, 'rgba(120,90,40,.09)', 3, 61);
    c.strokeStyle = '#6a2a24'; c.lineWidth = 9; c.strokeRect(22, 22, w - 44, h - 44); c.lineWidth = 2.5; c.strokeRect(38, 38, w - 76, h - 76);
    picture(c, 62, 64, w - 124, 262); c.strokeStyle = '#3a1c14'; c.lineWidth = 4; c.strokeRect(62, 64, w - 124, 262);
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#6a2a24'; c.font = '700 42px Georgia, serif'; c.fillText('FAST PASSENGER TRAINS DAILY', w / 2, 360, w - 130);
    c.fillStyle = '#2a2320'; c.font = '700 66px Georgia, serif'; c.fillText(`${MONTHS[month - 1]}  ${year}`, w / 2, 418, w - 130);
    const cx = i => 105 + i * 112; c.font = '700 30px Georgia, serif'; ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].forEach((d, i) => c.fillText(d, cx(i), 474));
    c.fillRect(62, 496, w - 124, 3);
    c.font = '700 40px Georgia, serif'; for (let d = 1; d <= days; d++) { const k = d - 1 + first, col = k % 7, row = Math.floor(k / 7); c.fillStyle = col === 0 ? '#9a2a24' : '#2a2320'; c.fillText(String(d), cx(col), 526 + row * 44); }
    if (ring) { const k = ring - 1 + first, x0 = cx(k % 7), y0 = 526 + Math.floor(k / 7) * 44; c.strokeStyle = 'rgba(196,26,28,.93)'; c.lineCap = 'round'; c.lineWidth = 9; c.beginPath();
      for (let a = -.6; a < 2 * Math.PI + .3; a += .05) { const r = 31 + 3 * Math.sin(a * 3), x = x0 + r * 1.2 * Math.cos(a), y = y0 + r * .8 * Math.sin(a) + a * .9; a === -.6 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
  });
  const card = M.matte('#c6ae82', .88), W = CAL.w, H = CAL.h, P = CAL.pad;
  inner.add(mesh(new THREE.BoxGeometry(W, H, .003), [card, card, card, card, front, card], 'calendar sheet', 0, H / 2, .0015));
  // the tin strips that bind its top and bottom edges, and the nail through the top one
  const tin = new THREE.MeshStandardMaterial({ color: '#8b8f8e', metalness: .85, roughness: .4 });
  for (const y of [H - .0065, .0065]) inner.add(mesh(G.rbox(W, .013, .0022, .0009), tin, 'calendar rail', 0, y, .0039));
  inner.add(mesh(new THREE.CylinderGeometry(.0018, .0018, .0036, 10).rotateX(Math.PI / 2), M.iron(.5), 'calendar nail', 0, H - .0065, .0062), mesh(new THREE.CylinderGeometry(.0042, .0042, .0012, 18).rotateX(Math.PI / 2), M.iron(.45), 'calendar nail', 0, H - .0065, .0086));
  inner.add(mesh(new THREE.TorusGeometry(.0052, .0011, 8, 24), M.brass(.34), 'calendar nail', 0, H - .0065, .0062));      // the eyelet the nail goes through
  // the pad: its card back, the binding at the top, the leaves (leaves[0] on top), each hinged at its top edge
  inner.add(mesh(G.rbox(P.w + .012, P.h + .012, .0052, .0012), M.matte('#6a2a24', .8), 'calendar pad', 0, P.y, .0056));
  inner.add(mesh(G.rbox(P.w + .012, .012, .003, .0012), tin, 'calendar binding', 0, P.y + P.h / 2 + .006, .0095));
  for (const x of [-.07, .07]) inner.add(mesh(new THREE.BoxGeometry(.016, .0018, .0006), M.iron(.4), 'calendar binding', x, P.y + P.h / 2 + .006, .01102));
  const leafMat = d => new THREE.MeshStandardMaterial({ map: sheet(512, 384, (c, w, h) => { c.fillStyle = '#fbf6e6'; c.fillRect(0, 0, w, h); specks(c, w, h, 1800, 'rgba(120,90,40,.09)', 2, 70 + d); c.fillStyle = '#9a2a24'; c.fillRect(0, 0, w, 66); c.fillStyle = '#f6ecd0'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 44px Georgia, serif'; c.fillText(`${MONTHS[month - 1]} ${year}`, w / 2, 35, w - 40);
    const wd = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'][(first + d - 1) % 7]; c.fillStyle = '#2a2320'; c.font = '700 230px Georgia, serif'; c.fillText(String(d), w / 2, 210); c.font = '700 40px Georgia, serif'; c.fillText(wd, w / 2, 346); }), roughness: .84, envMapIntensity: .55, side: THREE.FrontSide });
  const leafBack = new THREE.MeshStandardMaterial({ map: sheet(256, 192, (c, w, h) => { c.fillStyle = '#efe7d0'; c.fillRect(0, 0, w, h); specks(c, w, h, 900, 'rgba(120,90,40,.12)', 2, 91); }), roughness: .9, envMapIntensity: .5, side: THREE.BackSide });   // a leaf is printed on one side: its back is bare paper
  const list = leaves.map((d, i) => { const leaf = new THREE.Group(); leaf.name = 'calendar leaf ' + d; leaf.userData.day = d; leaf.position.set(0, P.y + P.h / 2, .0086 + (leaves.length - 1 - i) * .0004);
    const paper = new THREE.PlaneGeometry(P.w - i * .0008, P.h - i * .0006, 4, 6); for (const m of [leafMat(d), leafBack]) leaf.add(mesh(paper, m, 'calendar leaf ' + d, 0, -(P.h - i * .0006) / 2, 0)); inner.add(leaf); return leaf; });

  const st = { day: leaves[0], open: 0 };
  const pose = () => { list.forEach((q, i) => { q.visible = q.userData.day >= st.day; q.rotation.x = i ? 0 : -LIFT * RAD * Math.max(0, Math.min(1, st.open)); }); };
  const set = (p = {}) => { if (p.day != null) st.day = p.day; if (p.open && p.open['day leaf'] != null) st.open = p.open['day leaf']; pose(); return api; };
  const V = p => p.map(v => v * scale), k = (t, p, l, fov) => [t, ...V(p), ...V(l), fov];
  const opens = [{ name: 'day leaf', part: list[0].name, kind: 'turn', at: 'end', motion: 'flip', limits: { deg: [0, LIFT] }, source: 'A', axis: [-1, 0, 0], min: 90, set: v => set({ open: { 'day leaf': v } }) }];
  const walk = { for: 1.4, at: { 'day leaf': 2.4 }, legs: [{ name: 'along the wall', keys: [k(0, [.55, .36, .85], [0, .27, 0], 36), k(2.2, [.18, .24, .84], [0, .18, 0], 32), k(4.4, [-.24, .26, .80], [0, .18, 0], 32), k(6.4, [-.05, .36, .78], [0, .30, 0], 36)] }] };
  const fixed = { 'calendar nail': 'driven into the wall' }; for (const q of list.slice(1)) fixed[q.name] = 'comes free only after the leaf over it is torn off';
  const api = { group, set, opens, walk, leaves: list, sections: [], plain: 'a printed thing hung on a wall: no rooms', fixed, drawn: { 'calendar leaf': 'printed paper leaves of the pad' }, grips: [], dims: { w: W * scale, h: H * scale } };
  group.userData.set = set; group.userData.leaves = list; pose(); return api;
}

// for the film: as its ticket_desk.js gave it: real size, the print facing -x, the 15th ringed; userData.leaves (leaves[0] on top, userData.day)
export const calendar = (ctx, { leaves = [2, 9, 14] } = {}) => { const O = build(ctx, { ring: 15, leaves }); O.group.children[0].rotation.y = -Math.PI / 2; return O.group; };

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  const rest = { open: { 'day leaf': 0 } };
  return stage(ctx, O, { kind: 'wall', views: [{ pos: [0, .30, 1.12], look: [0, .27, 0], fov: 34, set: rest }, { pos: [.62, .34, .72], look: [0, .26, 0], fov: 36, set: rest },
    { pos: [.20, .16, .46], look: [0, .14, 0], fov: 34, set: { open: { 'day leaf': .45 } } }, { pos: [-.22, .40, .88], look: [0, .34, 0], fov: 34, set: rest }] });
}
