// sets/hostel.js (Cons & Coins): an Indian college hostel round a courtyard, our own design (no real place, name or logo). Needs sets/bazaar.js beside it (its bench LEND: collector, materials, small makers).
// Metres, Y up, yard y = 0. The front runs along X (-13 … 13) at z = 0 and looks to +Z over the yard (z 0 … 16). Four floors of 3.1 m.
//   x < -3: windows · x > -3: open galleries 1.8 m deep with railings and room doors · stair in front of the gallery, x 4.6 → -.4, up to floor 1, with a dry corner under it (NOOK)
//   Bittu's window: top floor, x = -7.8, sill 10.25, chest-high iron grill, two shutters; behind it his real room (ROOM). Mess kitchen: ground floor, door at x = -10.
// build(ctx) → { group, set({ t, floor: [4 × 0…1], wins: [4 × 0…1], room, mess, yard }), anchors, stats }. floor = gallery lamps, wins = lit windows of that floor, room = his lamps, yard = the string of bulbs.
//   A value left out keeps its last value; everything is a pure function of what is passed in. No people, no light state, no sky.
import * as THREE from 'three';
import * as FOL from '../kit/foliage.js';
import { rng } from '../core/util.js';
import { V, M, C, mixc, revolve, TAU, PLANE } from './news_kit.js';
import { LEND as Q } from './bazaar.js';

const PI = Math.PI, H = 3.1, { EW, EL, E3, WARM, COOL } = Q;
export const FLOOR = [0, H, 2 * H, 3 * H], TOP = 4 * H, WIN = { x: -7.8, w: 1.6, y: 3 * H + .95, h: 1.6 }, ROOM = { x0: -10.1, x1: -5.5, z0: -3.9, z1: -.24, y: 3 * H }, NOOK = [1.0, 0, .75], MESS = { x: -10, w: 1.7, h: 2.35 }, DEPTH = 1.8;
export const TABLE = [-7.9, 3 * H, -1.95], STOOLS = [[-9.3, 3 * H, -1.9], [-6.03, 3 * H, -1.4], [-8.75, 3 * H, -1.05]], SEAT = [-7.9, 3 * H, -2.75];   // free way round the right end of the table: x -7.1 … -6.5, then to the window
export const HOOKS = [-8.86, -8.65, -8.44].map(x => [x, 1.70, .115]);      // tips of the hooks right of the mess door: [0] the ladle's, empty
const PAL = { wall: '#e6a878', wall2: '#efc092', band: '#a94f3a', trim: '#f7ead0', iron: '#1f6f6c', door: ['#2f6f9a', '#3a8a6a', '#b5533a', '#2f6f9a'], floor: '#b7a48e', in: '#f2dcae', in2: '#3a8f8a' };

// a wall from x0 to x1, y0 to y1 with holes [{ x, w, y, h }] (y from the ground); its face at z, .24 thick
function holed(z, x0, x1, y0, y1, face, holes, c, k = 'wall', d = .24) { const piece = (a, b, u, v) => b - a > .01 && v - u > .01 && z.box(k, (a + b) / 2, (u + v) / 2, face - d / 2, b - a, v - u, d, c); let x = x0;
  for (const q of [...holes].sort((a, b) => a.x - b.x)) { const a = q.x - q.w / 2, b = q.x + q.w / 2; piece(x, a, y0, y1); piece(a, b, y0, q.y); piece(a, b, q.y + q.h, y1); x = b; } piece(x, x1, y0, y1); }

function wing(z, I, R, U, f) {      // the window side of one floor
  const y = FLOOR[f], holes = [-11.7, -9.75, -7.8, -5.85, -4.0].map((x, i) => f === 0 ? (i === 1 ? null : i === 0 ? null : { x, w: 1.0, y: 1.0, h: 1.3 }) : f === 3 && i === 2 ? { ...WIN } : { x, w: 1.0, y: y + .95, h: 1.3 }).filter(Boolean); if (f === 0) holes.push({ x: MESS.x, w: MESS.w, y: 0, h: MESS.h });
  const c = f % 2 ? PAL.wall : PAL.wall2; holed(z, -13, -3, y, y + H, 0, holes, c); z.box('lime', -8, y + H - .06, .05, 10.2, .14, .16, PAL.trim, .02);
  for (const q of holes) { if (q.x === MESS.x && f === 0) continue; if (q.x === WIN.x && f === 3) continue; Q.windowUnit(z, R, U, q.x, q.y, q.w, q.h, { trim: PAL.trim, acc: PAL.door[(f + Math.round(q.x)) & 3], win: R() < .55 && (f || q.x > -7) ? 'shutter' : 'grille', wall: c, iron: PAL.iron }, false); }
  for (const [x, a, b] of [[-3.12, -1.98, -.24], [-12.88, -5.3, -.24], [12.9, -5.3, -.20]]) z.box('wall', x, y + H / 2, (a + b) / 2, .24, H, b - a, c);      // the ends of the house
  z.box('plain', -3.12, y + H / 2, .06, .09, H, .09, '#d8d2c4'); if (f && f < 3) Q.washline(z, R, [-6.9, y + .72, .34], [-4.5, y + .72, .34], 3);
  if (f === 0) { z.box('lime', -8, .5, .012, 10, 1.0, .03, PAL.band); }
}
function gallery(z, I, R, U, f, pools) {
  const y = FLOOR[f], x0 = -3, x1 = 13, back = -DEPTH, c = f % 2 ? PAL.wall2 : PAL.wall, n = 5, bay = (x1 - x0) / n;
  z.box('lime', 5, y - .07, back / 2 + .06, 16, .14, DEPTH + .12, PAL.floor, .02); z.box('lime', 5, y - .07, .10, 16.1, .20, .10, PAL.trim, .02);
  const doors = Array.from({ length: n }, (_, i) => ({ x: x0 + (i + .32) * bay, w: .95, y: y + .02, h: 2.12 })), wins = Array.from({ length: n }, (_, i) => ({ x: x0 + (i + .74) * bay, w: .8, y: y + 1.0, h: 1.1 }));
  holed(z, x0, x1, y, y + H, back, [...doors, ...wins], c, 'wall', .16); z.box('lime', 5, y + .45, back + .012, 16, .9, .03, mixc(PAL.band, c, .15));
  doors.forEach((d, i) => { const open = (i * 3 + f * 2) % 4 === 1, k = PAL.door[(i + f) & 3]; for (const s of [-1, 1]) z.box('wood', d.x + s * (d.w / 2 + .03), d.y + d.h / 2, back + .02, .08, d.h, .10, PAL.trim); z.box('wood', d.x, d.y + d.h + .03, back + .02, d.w + .16, .08, .10, PAL.trim);
    if (open) { z.box('lime', d.x, d.y + d.h / 2, back - .9, d.w + .5, d.h, .04, '#f0c988', 0, EW('#ffbe6a', 1.5)); z.box('cloth', d.x, d.y + d.h - .06, back + .03, d.w, .04, .04, '#8a5a30'); Q.sheet(z, d.x - .12, d.y + d.h - .08, back + .04, d.w * .68, 1.65, [Q.WASH[(i + f * 3) % 9], '#f6e6c0'], i + f, { folds: 3, band: .12, sway: .05 }); }
    else { for (const s of [-1, 1]) { z.box('wood', d.x + s * d.w / 4, d.y + d.h / 2, back - .04, d.w / 2 - .02, d.h, .05, k, .008); for (const q of [.28, .72]) z.box('wood', d.x + s * d.w / 4, d.y + d.h * q, back - .01, d.w / 2 - .16, d.h * .32, .03, mixc(k, '#ffffff', .12), .008); } z.box('metal', d.x + .06, d.y + 1.02, back + .02, .10, .03, .03, '#d9c27a'); }
    z.box('label', 0, 0, 0, .0001, .0001, .0001, '#ffffff'); });
  wins.forEach((w, i) => Q.windowUnit(z, R, U, w.x, w.y, w.w, w.h, { trim: PAL.trim, acc: PAL.door[(i + f + 1) & 3], win: 'grille', wall: c, iron: PAL.iron, chhajja: false }, false) );
  for (let i = 0; i <= n; i++) { const x = Math.min(x1 - .16, Math.max(x0 + .16, x0 + i * bay)); z.box('wall', x, y + H / 2, -.05, .30, H, .30, c, .02); z.box('lime', x, y + .14, -.05, .37, .28, .37, PAL.trim, .02); z.box('lime', x, y + H - .42, -.05, .38, .10, .38, PAL.trim, .02); }
  z.box('wall', 5, y + H - .24, -.05, 16, .22, .24, c, .01);
  for (let i = 0; i < n; i++) { const x = x0 + (i + .5) * bay; Q.tube(z, x, y + H - .28, back + .12, 1.1, 0, EL(i % 2 ? '#fff0cf' : COOL, 5)); if (i % 2 === 0) pools.push([x, y + H - .55, -.95, 4.6, i % 4 ? '#ffe0ac' : '#ffe9c4', 1.15]); }
  if (f > 0) { const cut = f === 1 ? [[x0 + .3, -1.75], [-.35, x1 - .3]] : [[x0 + .3, x1 - .3]]; for (const [a, b] of cut) if (b - a > .3) Q.railing(z, a, b, y, .02, 'iron', PAL.iron, PAL.trim); }
  // the things of forty students
  if (f > 0) for (let i = 0; i < 4; i++) { const x = x0 + 1.6 + i * 3.9 + R() * .8; if (R() < .6) { const w = .6 + R() * .5, k = Q.WASH[Math.floor(R() * 9)]; Q.sheet(z, x, y + .99, .085, w, .55 + R() * .3, [k, mixc(k, '#ffffff', .5)], R() * 6, { folds: 2, band: .18, sway: .04 }); } if (R() < .5) Q.pot(z, R, x + 1.2, y, -.35, .75); if (R() < .5) Q.crate(z, x + .4, y, back + .35, .5, .3, .36, R(), '#a9784a'); }
  if (f === 2) Q.washline(z, R, [3.8, y + 2.25, -.75], [9.4, y + 2.25, -.75], 7); if (f === 0) { Q.bench(z, 9.4, 0, -1.35, 1.7); Q.stool(z, 7.6, 0, -1.2, '#c9413a'); Q.crate(z, 12.1, 0, -1.2, .6, .4, .45, .2); }
}
function stair(z) { const n = 17, xa = 4.6, xb = -.35, w = 1.2, zc = .14 + w / 2, dx = (xa - xb) / n, dy = H / n;      // rises toward -x
  for (let i = 0; i < n; i++) { z.box('lime', xa - (i + .5) * dx, (i + 1) * dy - .03, zc, dx + .03, .06, w, '#cdbba2', .008); z.box('lime', xa - i * dx - .015, (i + .5) * dy, zc, .03, dy, w - .02, '#b8492f'); }
  const a = Math.atan2(H, xa - xb), len = Math.hypot(H, xa - xb); z.box('wall', (xa + xb) / 2 + .10, H / 2 - .16, zc, len, .16, w, '#d99a6a', 0, null, 0, 0, -a);
  z.box('lime', -1.05, H - .07, zc + .0, 1.4, .14, w + .02, PAL.floor, .02); for (const x of [-1.62, -.5]) z.box('wall', x, H / 2 - .07, zc + w / 2 - .12, .22, H - .14, .22, PAL.wall, .02);
  for (let i = 0; i <= 9; i++) { const u = i / 9, x = xa + (xb - xa) * u, y = H * u; z.bar('plain', [x, y, zc + w / 2 - .05], [x, y + .92, zc + w / 2 - .05], .014, PAL.iron, 6); } z.bar('wood', [xa, .95, zc + w / 2 - .05], [xb, H + .95, zc + w / 2 - .05], .035, '#8a4a2a', 8); z.bar('wood', [xb, H + .95, zc + w / 2 - .05], [-1.75, H + .95, zc + w / 2 - .05], .035, '#8a4a2a', 8);
  for (let i = 0; i < 6; i++) z.bar('plain', [xb - i * .28, H, zc + w / 2 - .05], [xb - i * .28, H + .92, zc + w / 2 - .05], .014, PAL.iron, 6); z.bar('wood', [-1.75, H + .95, zc + w / 2 - .05], [-1.75, H + .95, .16], .035, '#8a4a2a', 8); for (let i = 0; i < 5; i++) z.bar('plain', [-1.75, H, .2 + i * .24], [-1.75, H + .92, .2 + i * .24], .014, PAL.iron, 6);
  // the dry corner under it: old things, a blanket corner for the three
  z.box('wall', .9, 1.5, -.16, 4.6, 3.0, .2, '#e2b083'); z.box('lime', .9, .5, -.05, 4.6, 1.0, .03, mixc(PAL.band, '#000000', .1)); }

function mess(z, I, R, U, pools) { const a = MESS.x - 1.9, b = MESS.x + 2.0, d = -2.9;      // the kitchen behind its door
  z.box('lime', (a + b) / 2, .0, d / 2 - .1, b - a, .06, -d, '#c9a27a'); z.box('lime', (a + b) / 2, 1.5, d, b - a, 3.0, .08, '#f3c98a'); for (const x of [a, b]) z.box('lime', x, 1.5, d / 2 - .1, .08, 3.0, -d - .1, '#eab876'); z.box('lime', (a + b) / 2, 2.98, d / 2 - .1, b - a, .06, -d, '#f7e2b8');
  z.box('tile', (a + b) / 2, .62, d + .05, b - a, 1.2, .02, '#3f9a94'); z.box('wood', MESS.x + .1, .86, d + .42, 3.2, .06, .72, '#8a5a34', .01); z.box('wall', MESS.x + .1, .42, d + .45, 3.0, .84, .6, '#c9663f'); for (const y of [1.65, 2.1]) z.box('wood', MESS.x + .1, y, d + .18, 3.0, .04, .28, '#8a5a34', .008);
  for (let i = 0; i < 9; i++) { const x = MESS.x - 1.2 + i * .33, r = .075 + (i % 3) * .02; z.add('steel', revolve([[0, 0], [r, 0], [r * 1.08, .16], [r * 1.12, .165], [r, .15], [0, .15]], 18), M(x, i % 2 ? 1.67 : 2.12, d + .18), '#c9ccd2'); }
  for (const s of [-1, 1]) z.box('wood', MESS.x + s * (MESS.w / 2 + .04), MESS.h / 2, .02, .10, MESS.h, .14, PAL.trim); z.box('wood', MESS.x, MESS.h + .04, .02, MESS.w + .2, .10, .14, PAL.trim); z.box('lime', MESS.x, .04, .30, MESS.w + .5, .09, .6, '#cdbba2', .01);
  z.box('wood', HOOKS[1][0], 1.80, .02, .62, .11, .05, '#7a4a2a', .008); for (const [x, y, zz] of HOOKS) { z.bar('metal', [x, y + .10, .03], [x, y + .02, zz - .035], .008, '#e0d6c0', 6); z.bar('metal', [x, y + .02, zz - .035], [x, y, zz - .01], .008, '#e0d6c0', 6); z.bar('metal', [x, y, zz - .01], [x, y + .035, zz + .012], .008, '#e0d6c0', 6); }      // the skimmer and the sieve hang on the other two
  { const [x, y, zz] = HOOKS[1]; z.box('metal', x, y - .15, zz - .01, .018, .34, .008, '#cfd2d8'); z.add('metal', revolve([[0, 0], [.062, .008], [.066, .016], [.06, .016], [0, .006]], 22), M(x, y - .36, zz - .014, PI / 2), '#cfd2d8'); const [u, v, w] = HOOKS[2]; z.box('metal', u, v - .06, w - .01, .018, .15, .008, '#cfd2d8'); z.add('metal', new THREE.TorusGeometry(.082, .008, 8, 26), M(u, v - .21, w - .01), '#cfd2d8'); z.add('metal', Q.cyl(.08, .004, 22), M(u, v - .21, w - .018, PI / 2), '#8f949c'); }
  Q.pendant(z, I, MESS.x + .2, 2.95, 2.42, -1.35, '#b5452f', .2); z.bar('plain', [MESS.x, 2.86, .02], [MESS.x, 2.86, .42], .012, '#2a2422', 6); Q.pendant(z, I, MESS.x, 2.86, 2.62, .42, '#1d5a54', .15);
  pools.push([MESS.x + .2, 2.3, -1.35, 4.2, '#ffc47a', 1.5], [MESS.x, 2.5, .8, 4.4, '#ffbf70', 1.3]); }

function roof(z, R) { const c = PAL.wall2; z.box('lime', 0, TOP + .05, -2.6, 26.4, .16, 5.6, '#bfae98'); z.box('wall', 0, TOP + .55, .02, 26.2, .9, .16, c); z.box('lime', 0, TOP + 1.02, .02, 26.4, .09, .26, PAL.trim, .02); z.box('lime', 0, TOP - .02, .12, 26.4, .18, .30, PAL.trim, .03);
  for (let i = 0; i < 13; i++) z.box('lime', -12 + i * 2, TOP + .55, .115, 1.2, .5, .03, mixc(c, '#ffffff', .25)); Q.tank(z, -4.2, TOP + .13, -2.2, .75, '#1f2024'); Q.tank(z, 8.6, TOP + .13, -2.4, .7, '#2a5a8a'); Q.dish(z, 2.4, TOP + .13, -1.0, .5); Q.antenna(z, -10.6, TOP + .13, -1.6, 2.4); Q.washline(z, R, [3.4, TOP + 2.0, -1.3], [7.6, TOP + 2.0, -1.3], 5); for (const x of [3.4, 7.6]) z.bar('plain', [x, TOP, -1.3], [x, TOP + 2.02, -1.3], .025, '#7a6a58', 6);
  z.box('wall', 10.9, TOP + 1.4, -3.0, 3.2, 2.8, 2.6, PAL.wall); z.box('lime', 10.9, TOP + 2.85, -3.0, 3.6, .14, 3.0, PAL.trim, .02); }

function yard(z, I, R, U, pools) {
  z.box('lime', 0, -.06, 24, 90, .10, 60, '#b08a64'); const tones = ['#cdab88', '#c39f7c', '#d5b592', '#b9957a'];
  for (let i = 0; i < 22; i++) for (let j = 0; j < 12; j++) { const x = -12.6 + i * 1.2, zz = .7 + j * 1.2; if (Math.hypot(x + 11.6, zz - 12) < 1.7) continue; z.box('lime', x, .0, zz, 1.17, .04 + .008 * R(), 1.17, tones[Math.floor(R() * 4)]); }
  // wall of the yard with a gate on the right, lamps on its posts
  const zw = 16.2, g = [8.4, 11.6]; for (const [a, b] of [[-14, g[0]], [g[1], 14]]) { z.box('wall', (a + b) / 2, 1.05, zw, b - a, 2.1, .24, PAL.wall); z.box('lime', (a + b) / 2, 2.14, zw, b - a + .1, .12, .36, PAL.trim, .02); z.box('lime', (a + b) / 2, .35, zw - .13, b - a, .7, .03, PAL.band); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { z.box('wall', s * 14, 1.05, 1.5 + i * 2.9, .24, 2.1, 2.9, PAL.wall2); z.box('lime', s * 14, 2.14, 1.5 + i * 2.9, .36, .12, 2.95, PAL.trim); }
  for (const x of g) { z.box('wall', x, 1.35, zw, .5, 2.7, .5, PAL.wall2, .03); z.box('lime', x, 2.76, zw, .66, .12, .66, PAL.trim, .03); z.add('plain', new THREE.SphereGeometry(.16, 20, 14), M(x, 2.98, zw), '#fff2d8', EL(WARM, 3)); }
  for (const s of [-1, 1]) z.in(M(s < 0 ? g[0] + .25 : g[1] - .25, 0, zw, 0, s < 0 ? -2.2 : PI + 2.2, 0), () => { for (let i = 0; i < 8; i++) z.box('plain', .08 + i * .18, 1.1, 0, .022, 2.0, .022, PAL.iron); for (const y of [.2, 1.1, 2.0]) z.box('plain', .7, y, 0, 1.4, .05, .03, PAL.iron); });
  Q.bench(z, -4.6, .02, 5.4, 1.8, .15); Q.bench(z, 3.4, .02, 9.2, 1.8, -2.7);
  for (let i = 0; i < 4; i++) Q.bicycle(z, 9.0 + i * .75, .02, 2.7, 1.25 + (i % 2) * .08, ['#2f6f9a', '#b8322c', '#2a2a30', '#3a8a5a'][i]); z.bar('plain', [8.4, .7, 2.2], [12.2, .7, 2.2], .025, '#7a7a80', 8); for (const x of [8.4, 10.3, 12.2]) z.bar('plain', [x, 0, 2.2], [x, .7, 2.2], .025, '#7a7a80', 8);
  z.add('lime', Q.cyl(1.35, .42, 28, .04), M(-11.6, .2, 12), '#e9d9bd'); z.add('lime', Q.cyl(1.18, .06, 24), M(-11.6, .42, 12), '#6a4a32');
  // bin beside the stair, a tap, pots along the wall
  z.add('plain', revolve([[0, 0], [.21, 0], [.26, .62], [.28, .63], [.28, .66], [.24, .66], [.2, .06], [0, .06]], 24), M(5.3, .02, .75), '#2f7f5a'); for (let i = 0; i < 9; i++) Q.pot(z, R, -6.9 + i * .52 + R() * .2, .02, .42, .8 + R() * .35);
  // a string of bulbs over the yard
  const n = 34, f = z.wire([12.6, 9.1, .1], [-11.4, 7.6, 11.6], 1.7, .009, '#2a2224', 34, 'rope'); for (let i = 1; i < n; i++) { const p = f(i / n); I.put('bulbS', M(p[0], p[1] - .07, p[2], 0, 0, 0, 1.7, 1.7, 1.7), ['#ffffff', '#ffd9a0', '#ffe9c0'][i % 3]); }
  pools.push([0, 5.6, 6, 9, '#ffc98a', .5], [6, 6.5, 3, 7, '#ffc98a', .4], [-6, 5.6, 9, 8, '#ffc98a', .45], [g[0], 2.9, zw - .5, 4, '#ffc27a', .9]);
}
function far(z) { const R = rng(77), warm = ['#d9a884', '#c98f7a', '#d9c09a', '#b98a94', '#a8a0b4', '#c2a4a8']; for (let i = 0; i < 46; i++) { const a = i / 46 * TAU, r = 42 + R() * 34, x = Math.cos(a) * r, zz = 6 + Math.sin(a) * r, h = 8 + R() * 14 + (r > 58 ? 7 : 0), w = 9 + R() * 9; z.box('far', x, h / 2, zz, w, h, w * .8, warm[i % 6], 0, null, 0, -a + (R() - .5) * .5); if (i % 3 === 0) z.box('lime', x, h + .7, zz, 1.6, 1.5, 1.6, '#2a2a30'); } }

function room(z, I, R, U, pools, T) { const { x0, x1, z0, z1, y } = ROOM, w = x1 - x0, d = z1 - z0, xc = (x0 + x1) / 2, zc = (z0 + z1) / 2, h = 2.92;
  z.box('wood', xc, y - .02, zc, w, .05, d, '#a5673c'); for (let i = 1; i < 12; i++) z.box('plain', x0 + i * w / 12, y + .007, zc, .012, .003, d, '#6a3c22'); z.box('lime', xc, y + h, zc, w, .06, d, '#fbeed0'); z.box('lime', xc, y + h / 2, z0, w, h, .06, PAL.in); for (const x of [x0, x1]) z.box('lime', x, y + h / 2, zc, .06, h, d, mixc(PAL.in, '#e8b87a', .35)); z.box('lime', xc, y + .5, z0 + .035, w, 1.0, .02, PAL.in2); for (const [x, s] of [[x0, 1], [x1, -1]]) z.box('lime', x + s * .035, y + .5, zc, .02, 1.0, d, PAL.in2); z.box('wood', xc, y + 1.02, z0 + .05, w, .05, .05, PAL.trim);
  for (const [a, b] of [[x0, WIN.x - WIN.w / 2], [WIN.x + WIN.w / 2, x1]]) z.box('lime', (a + b) / 2, y + h / 2, z1 - .012, b - a, h, .02, PAL.in); z.box('lime', WIN.x, y + .47, z1 - .012, WIN.w, .95, .02, PAL.in2); z.box('lime', WIN.x, y + 2.74, z1 - .012, WIN.w, .38, .02, PAL.in);
  // bed on the right wall
  z.in(M(x1 - .50, y, z0 + 1.06), () => { z.box('wood', 0, .24, 0, .92, .10, 2.0, '#7a4426', .02); for (const s of [-1, 1]) for (const q of [-1, 1]) z.box('wood', s * .42, .2, q * .95, .07, .42, .07, '#7a4426', .01); z.box('wood', 0, .55, -.98, .92, .6, .05, '#7a4426', .02); z.box('plain', 0, .37, 0, .88, .18, 1.94, '#f3ead8', .05); z.box('plain', .02, .47, .35, .92, .07, 1.2, '#c9483a', .03); for (let i = 0; i < 4; i++) z.box('plain', .02, .508, -.12 + i * .3, .925, .012, .09, '#f3c14a', .004); z.box('plain', 0, .51, -.72, .62, .13, .36, '#7fb4c9', .05); });
  // shelf with books, a trophy, a clock-less wall of plans
  for (const yy of [1.45, 1.85]) z.box('wood', x0 + 1.35, y + yy, z0 + .17, 1.7, .035, .24, '#8a5230', .008); let bx = x0 + .58; for (let i = 0; i < 40; i++) { const bw = .025 + R() * .035, bh = .2 + R() * .1, row = i < 21 ? 1.467 : 1.867; if (i === 21) bx = x0 + .58; if (bx > x0 + 2.12) continue; z.box('plain', bx + bw / 2, y + row + bh / 2, z0 + .16, bw, bh, .17, ['#c9413a', '#2f6f9a', '#e0a83a', '#3a8a6a', '#6a3f7a', '#f0e2c4', '#d9713a'][Math.floor(R() * 7)], .004, null, 0, 0, i % 7 === 6 ? -.18 : 0); bx += bw + .004; }
  z.tag(U.poster[1], x0 + .036, y + 1.75, zc - .5, .62, .85, null, 0, PI / 2); z.tag(U.poster[2], x1 - .036, y + 1.8, zc - .1, .6, .82, null, 0, -PI / 2);
  // door at the back, his bag on a hook, a bat in the corner
  z.box('wood', x1 - 1.35, y + 1.02, z0 + .05, .86, 2.04, .06, PAL.door[0], .01); for (const s of [-1, 1]) z.box('wood', x1 - 1.35 + s * .47, y + 1.04, z0 + .05, .08, 2.1, .09, PAL.trim); z.box('wood', x1 - 1.35, y + 2.1, z0 + .05, 1.02, .08, .09, PAL.trim); z.box('metal', x1 - 1.67, y + 1.0, z0 + .1, .1, .03, .04, '#d9c27a');
  z.box('plain', x0 + .16, y + 1.5, z0 + 1.0, .2, .46, .36, '#3a5f9a', .06); z.box('plain', x0 + .27, y + 1.42, z0 + 1.0, .05, .22, .26, '#e0a83a', .02); z.box('wood', x0 + .2, y + .42, z1 - .35, .11, .56, .05, '#e2b87a', .02, null, -.12, 0, .12); z.bar('plain', [x0 + .165, y + .70, z1 - .385], [x0 + .13, y + .98, z1 - .42], .018, '#b8322c', 8);
  // his table and three empty stools; lamp, books, pens
  const [tx, , tz] = TABLE; z.box('wood', tx, y + .74, tz, 1.62, .045, .78, '#b5713a', .012); for (const s of [-1, 1]) for (const q of [-1, 1]) z.box('wood', tx + s * .74, y + .36, tz + q * .32, .055, .72, .055, '#8a4f28', .008); z.box('wood', tx, y + .62, tz - .33, 1.4, .12, .03, '#8a4f28');
  z.in(M(tx - .62, y + .763, tz - .2), () => { z.add('plain', Q.cyl(.085, .025, 24, .006), M(0, .012, 0), '#c9413a'); z.bar('plain', [0, .02, 0], [-.04, .30, 0], .011, '#c9413a', 8); z.bar('plain', [-.04, .30, 0], [.13, .44, .02], .011, '#c9413a', 8); z.in(M(.15, .42, .02, 0, 0, -.7), () => { z.add('plain', revolve([[.02, .09], [.045, .08], [.10, 0], [.094, 0], [.04, .07], [0, .08]], 26, true), M(), '#c9413a'); z.add('plain', new THREE.SphereGeometry(.036, 16, 12), M(0, .02, 0), '#fff2d0', EL(WARM, 10)); }); });
  [['#2f6f9a', .30], ['#e0a83a', .27], ['#c9413a', .24]].forEach(([c, s], i) => z.box('plain', tx + .58, y + .785 + i * .045, tz - .12, s, .042, s * .72, c, .006, null, 0, .2 * i - .2)); for (const s of [-1, 1]) z.box('plain', tx + .02 + s * .118, y + .768, tz - .13, .23, .012, .31, '#fbf6e6', .003, null, 0, 0, s * .03); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) z.box('plain', tx + .02 + s * .118, y + .778 + (s > 0 ? .0 : 0), tz - .24 + i * .035, .17, .002, .006, '#5a6a9a', 0, null, 0, 0, s * .03);
  STOOLS.forEach(([x, , zz], i) => Q.stool(z, x, y, zz, ['#e0a83a', '#3a8a6a', '#c9413a'][i], .44)); Q.stool(z, SEAT[0], y, SEAT[2], '#2f6f9a', .44);
  const n = 16, f = z.wire([x0 + .1, y + 2.55, z0 + .1], [x1 - .1, y + 2.6, z0 + .1], .22, .005, '#2a2224', 16); for (let i = 1; i < n; i++) { const p = f(i / n); I.put('bulb', M(p[0], p[1] - .04, p[2], 0, 0, 0, .8, .8, .8), ['#ffe0a0', '#ffc9a0', '#fff0d0'][i % 3]); }
  pools.push([tx - .4, y + 1.15, tz, 2.9, '#ffca80', 1.25], [xc, y + 2.4, z0 + .5, 3.6, '#ffd092', .9], [x1 - .8, y + 2.2, zc, 3, '#ffc27a', .5]);
}
// the window itself: frame, chest-high grill, shutters folded back to the wall
function heroWindow(z) { const { x, w, y, h } = WIN; for (const s of [-1, 1]) z.box('wood', x + s * (w / 2 - .035), y + h / 2, -.12, .07, h, .2, PAL.trim, .008); z.box('wood', x, y + h - .035, -.12, w, .07, .2, PAL.trim, .008); z.box('lime', x, y - .03, .05, w + .26, .08, .42, PAL.trim, .014); z.box('lime', x, y + h + .20, .26, w + .5, .06, .6, '#c9603f', .01, null, .2);
  const top = .56; for (let i = 0; i <= 10; i++) z.box('plain', x + (i / 10 - .5) * (w - .16), y + top / 2, -.03, .02, top, .02, PAL.iron); for (const q of [.05, top]) z.box('plain', x, y + q, -.03, w - .12, .032, .032, PAL.iron, .006); for (let i = 0; i < 5; i++) z.add('plain', new THREE.TorusGeometry(.105, .009, 8, 28), M(x + (i / 5 - .4) * (w - .16), y + top * .53, -.025), '#d9a441');
  for (const s of [-1, 1]) z.in(M(x + s * w / 2, y, .03, 0, s > 0 ? -.12 : PI + .12, 0), () => Q.shutterLeaf(z, w / 2 - .03, h, PAL.door[1])); }

export async function build(ctx) {
  const group = new THREE.Group(); group.name = 'hostel'; ctx.scene.add(group); const { U, T } = Q.kit(), I = {}, Z = {}, P = {}, zone = k => { Z[k] = new Q.Zone(k); P[k] = []; I[k] = Q.goods(); return [Z[k], I[k]]; };
  const run = (k, fn) => { const [z, i] = zone(k), back = Q.open(i); try { fn(z, i, P[k]); } finally { back(); } };
  for (let f = 0; f < 4; f++) run('f' + f, (z, i, p) => { const R = rng(300 + f * 17); z.plainEdges = true; wing(z, i, R, U, f); gallery(z, i, rng(700 + f * 31), U, f, p); if (f === 0) stair(z); });
  run('mess', (z, i, p) => mess(z, i, rng(41), U, p)); run('yard', (z, i, p) => { yard(z, i, rng(5), U, p); roof(z, rng(9)); }); run('room', (z, i, p) => { room(z, i, rng(23), U, p, T); heroWindow(z); }); run('far', z => far(z));
  const N = 6, UN = {}, mats = {}; for (const k in Z) { while (P[k].length < N) P[k].push([0, -99, 0, .1, '#000000', 0]); P[k].length = N; UN[k] = Q.uniforms(P[k]); mats[k] = Q.materials(UN[k], N, U, T, true); }
  for (const k in Z) { for (const l in Z[k].L) { const m = Z[k].L[l].mesh(mats[k](l), { cast: Q.cast(l) && k !== 'far', name: `hostel ${k} ${l}` }); if (m) group.add(m); } I[k].into(group, mats[k]); }
  const fol = await FOL.build(ctx, { parent: group, trees: [{ x: -11.6, z: 12, h: 8.6, r: 2.7, seed: 5, grate: false }, { x: 18.5, z: 9, h: 8, r: 2.4, seed: 9 }, { x: 5, z: 22, h: 8.5, r: 2.5, seed: 13 }, { x: -6, z: 23, h: 7.6, r: 2.2, seed: 23 }, { x: -19, z: 5, h: 8, r: 2.3, seed: 31 }], shrubs: [{ x: -2.4, z: 14.9, r: .7, seed: 3 }, { x: .2, z: 15.1, r: .6, seed: 4 }, { x: 3.4, z: 15, r: .7, seed: 6 }] });
  // the board of the mess, in the caption face
  { const c = document.createElement('canvas'); c.width = 512; c.height = 200; const g = c.getContext('2d'); g.fillStyle = '#1f5f6a'; g.fillRect(0, 0, 512, 200); g.strokeStyle = '#ffe6a0'; g.lineWidth = 8; g.strokeRect(14, 14, 484, 172); g.fillStyle = '#ffe6a0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 130px ${Q.font()}`; g.fillText('मेस', 256, 112); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, .45, .04), [0, 1, 2, 3, 4, 5].map(i => new THREE.MeshStandardMaterial(i === 4 ? { map: t, roughness: .7 } : { color: '#17464e', roughness: .8 }))); b.name = 'mess board'; b.position.set(MESS.x - 1.75, 2.2, .04); b.castShadow = b.receiveShadow = true; group.add(b); }
  // real lamps light the people as well: one a floor, mess, room, yard
  const L = { f0: [2.6, 2.6, -.6, 7, '#ffe2b4', 7], f1: [2.6, H + 2.6, -.5, 8, '#ffe2b4', 8], f2: [2.6, 2 * H + 2.6, -.5, 8, '#ffe2b4', 8], f3: [2.6, 3 * H + 2.6, -.5, 8, '#ffe2b4', 8], mess: [MESS.x + .3, 2.3, .55, 6, '#ffc890', 7], room: [TABLE[0] - .25, ROOM.y + 1.75, -1.45, 6, '#ffd49a', 7], yard: [1, 6, 7, 16, '#ffcf98', 26] }, PL = {}; for (const k in L) { PL[k] = Q.lampLight(L[k], group); PL[k].name = 'hostel lamp ' + k; }
  const st = { t: 0, floor: [1, 1, 1, 1], wins: [1, 1, 1, 1], room: 1, mess: 1, yard: 1 };
  function set(o = {}) { for (const k in st) if (o[k] != null) st[k] = o[k]; const lamp = { mess: st.mess, room: st.room, yard: st.yard, far: 1 }; for (const k in UN) { const f = k[0] === 'f' && k !== 'far' ? +k[1] : -1; UN[k].uT.value = st.t; UN[k].uLamp.value = f >= 0 ? st.floor[f] : lamp[k]; UN[k].uWin.value = f >= 0 ? st.wins[f] : 1; } mats.far('far').emissiveIntensity = 1.3 * (st.city ?? 1); for (const k in PL) PL[k].intensity = PL[k].userData.k * (k[0] === 'f' ? st.floor[+k[1]] : lamp[k]); fol.set({ t: st.t }); }
  st.city = 1; set(); group.updateMatrixWorld(true);
  const anchors = { window: [WIN.x, WIN.y + .7, 0], room: [TABLE[0], ROOM.y + 1.1, TABLE[2]], nook: NOOK, mess: [MESS.x, 1.3, 0], gate: [10, 1.2, 16.2], stand: [9.5, .8, 2.7] };
  const stats = () => { let triangles = 0, draws = 0; group.traverse(o => { if (o.isMesh && o.visible) { const g = o.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); draws++; } }); return { triangles: Math.round(triangles), draws }; };
  return { group, set, anchors, stats, lamps: PL };
}
// ?m=sets/hostel&t=view: 0 whole front · 1 yard, eye height · 2 mess · 3 under the stair · 4 gallery 2 · 5 window from outside · 6 room · 7 out of the window · 8 roof and town · 9 gate   ?sky=<preset>
export async function demo(ctx) { const SK = await import('../world/skies.js'), name = ctx.Q.get('sky') || 'city_evening', sky = await SK.build(ctx, { preset: name }), s = sky.stateOf(name); sky.bake(name); ctx.setState(s, false, true); sky.set(name); const h = await build(ctx); window.HS = h; ctx.scene.add(new THREE.HemisphereLight('#a9b6ff', '#c9a08c', 1.1));
  const W = [[1.5, 5.2, 17.5, -1, 6.2, 0, 58], [4, 1.6, 9.5, -3, 3.2, 0, 60], [-7.6, 1.6, 4.0, -10, 1.4, 0, 52], [3.6, 1.2, 4.0, .8, .9, .4, 50], [-1.2, 8.0, 3.2, 5, 7.3, -1, 58], [-6.2, 11.3, 4.0, -7.8, 11, 0, 48], [-7.7, 11.0, -.05, -7.8, 10.4, -3, 70], [-8.0, 11.0, -2.9, -6.8, 8.6, 6, 66], [0, 22, 22, 0, 9, -6, 60], [2, 2.2, 5, 9.5, 1.4, 14, 58]];
  return { dur: W.length, update(t) { const v = W[Math.min(W.length - 1, Math.floor(t + 1e-6))]; h.set({ t }); ctx.setCam(v.slice(0, 3), v.slice(3, 6), v[6]); } }; }
