// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/office_laptop.js: thin aluminium unibody laptop without a logo with a live mail client on its screen. Base with rounded corners and bevelled edges,
// recessed black keyboard well with 78 keys (US layout, fine legends), large glass touchpad, perforated speakers, ports, hinge, lid with a thin black bezel, camera,
// rubber feet, brushed aluminium lid back with a round accent sticker. Units: metres (base 0.326 x 0.226 x 0.015 m, screen 0.31 x 0.194 m).
// Screen: mail client (canvas 2048 x 1280, ctx.screenMaterial) driven by mailState(t, sendAt): typing -> cursor to SEND -> click -> Sending... -> Sent with a toast.
// API: buildLaptop(ctx, { scr, accent }) -> { group, lid, screen, tex, hinge, portL, keys, size } (scr = where the screen centre must be, in the parent frame; the base is placed from it);
//   drawMail(g, W, H, e, t, state, ts, text) draws the screen (e = mailState(...); text = { from, dept, to, count, subject, attach, date, time, clock } overrides MAIL);
//   mailState(t, sendAt, { typeFrom }) -> { mode, typed, cursor, press, prog } (sendAt = click time in s, null = a finished draft);
//   build(ctx, o) -> { group, set({ sendAt, text }), update(t) } standalone laptop with its base at o.origin (default [0, 0, 0]), o.rot, o.sendAt, o.text, o.accent.
// Example: const lap = await (await import('./office_laptop.js')).build(ctx, { origin: [x, deskTop, z], sendAt: 2.5, text: { subject: 'Team offsite' } });
import * as THREE from 'three';
import { clamp, ease } from '../core/util.js';
import { mat, mesh, rrect, slab, merged, tg, metal, font, fitText, rng, canvasTex } from './office_kit.js';

// state of the mail screen at time t (s): typing from typeFrom until sendAt - 0.6, pointer to SEND, click at sendAt, sending 0.3 s, then Sent (with the toast).
// sendAt = null: a finished draft (all text typed, no pointer).
export function mailState(t, sendAt = null, { typeFrom = 0 } = {}) {
  if (sendAt == null) return { mode: 'compose', typed: 1, cursor: 0, press: 0 };
  const s = sendAt;
  if (t < s - .6) return { mode: 'compose', typed: clamp((t - typeFrom) / Math.max(.01, s - .6 - typeFrom)), cursor: 0, press: 0 };
  if (t < s) return { mode: 'aim', typed: 1, cursor: ease((t - (s - .6)) / .5), press: 0 };
  if (t < s + .2) return { mode: 'press', typed: 1, cursor: 1, press: 1 - Math.abs((t - s) / .2 * 2 - 1) };
  if (t < s + .5) return { mode: 'sending', typed: 1, cursor: 1, press: 0, prog: (t - s - .2) / .3 };
  return { mode: 'sent', typed: 1, cursor: 1, press: 0 };
}

export const SW = 2048, SH = 1280, SCR_W = .31, SCR_H = SCR_W * SH / SW;     // canvas and screen size (0.31 x 0.194 m)
const BW = .3256, BD = .2262, BH = .0148, BR = .0125;                         // base: width, depth, height, corner radius (about 14 inch)
const LW = BW, LH = .2236, LT = .0052, CHIN = .0175, TILT = .2;             // lid: width, height, thickness, chin below the display, tilt backward (rad)
const U = .0187, GAP = .0021, KB_Z0 = -.1005, KB_W = 14.5 * U, KB_D = 5.55 * U;   // keyboard: pitch, gap, top edge, width, depth

// layout: [legend, width in u, style]; style: c = letter in the centre, d = two characters, l / r = small text bottom left / right, f = function key, a = arrow
const ROWS = [
  [['esc', 1.45, 'l'], ...Array.from({ length: 12 }, (_, i) => ['F' + (i + 1), 1, 'f']), ['', 1.05, 'id']],
  [['~`', 1, 'd'], ['!1', 1, 'd'], ['@2', 1, 'd'], ['#3', 1, 'd'], ['$4', 1, 'd'], ['%5', 1, 'd'], ['^6', 1, 'd'], ['&7', 1, 'd'], ['*8', 1, 'd'], ['(9', 1, 'd'], [')0', 1, 'd'], ['_-', 1, 'd'], ['+=', 1, 'd'], ['delete', 1.5, 'r']],
  [['tab', 1.5, 'l'], ...'QWERTYUIOP'.split('').map(c => [c, 1, 'c']), ['{[', 1, 'd'], ['}]', 1, 'd'], ['|\\', 1, 'd']],
  [['caps lock', 1.8, 'l'], ...'ASDFGHJKL'.split('').map(c => [c, 1, 'c']), [':;', 1, 'd'], ['"\'', 1, 'd'], ['return', 1.7, 'r']],
  [['shift', 2.3, 'l'], ...'ZXCVBNM'.split('').map(c => [c, 1, 'c']), ['<,', 1, 'd'], ['>.', 1, 'd'], ['?/', 1, 'd'], ['shift', 2.2, 'r']],
  [['fn', 1, 'l'], ['control', 1, 'l'], ['option', 1, 'l'], ['command', 1.25, 'l'], ['', 5, 'c'], ['command', 1.25, 'r'], ['option', 1, 'r'], ['◀', 1, 'aL'], ['▲', 1, 'aU'], ['▼', 1, 'aD'], ['▶', 1, 'aR']],
];
// key rectangles in base coordinates (x right, z toward the user): { x, z, w, d, lab, st }
function keyRects() {
  const out = []; let z = KB_Z0;
  ROWS.forEach((row, ri) => { const rd = ri === 0 ? .55 * U : U; let x = -KB_W / 2;
    for (const [lab, w, st] of row) { const kw = w * U - GAP, cx = x + w * U / 2;
      if (st === 'aU' || st === 'aD') { const hd = (rd - GAP) / 2 - GAP * .25; out.push({ x: cx, z: z + rd / 2 + (st === 'aU' ? -1 : 1) * (hd / 2 + GAP * .35), w: kw, d: hd, lab, st }); if (st === 'aU') { x += 0; continue; } }
      else if (st === 'aL' || st === 'aR') { const hd = (rd - GAP) / 2 - GAP * .25; out.push({ x: cx, z: z + rd / 2 + hd / 2 + GAP * .35, w: kw, d: hd, lab, st }); }
      else out.push({ x: cx, z: z + rd / 2, w: kw, d: rd - GAP, lab, st });
      x += w * U; }
    z += rd; });
  return out;
}
// key legends into a canvas (light grey characters on a transparent background)
function drawLegends(g, W, H, keys) {
  const s = W / KB_W, X = x => (x + KB_W / 2) * s, Z = z => (z - KB_Z0) * s; g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.textBaseline = 'middle';
  for (const k of keys) { const cx = X(k.x), cz = Z(k.z), w = k.w * s, d = k.d * s, pad = 14;
    if (k.st === 'c' && k.lab) { g.font = font(500, 40); g.textAlign = 'center'; g.fillText(k.lab, cx, cz + 2); }
    else if (k.st === 'd') { g.textAlign = 'center'; g.font = font(500, 27); g.fillText(k.lab[0], cx, cz - 22); g.font = font(500, 30); g.fillText(k.lab[1], cx, cz + 22); }
    else if (k.st === 'f') { g.textAlign = 'center'; g.font = font(500, 20); g.fillText(k.lab, cx, cz + 10); g.fillRect(cx - 9, cz - 16, 18, 3); }
    else if (k.st === 'l' || k.st === 'r') { g.font = font(500, k.lab.length > 5 ? 19 : 22); g.textAlign = k.st === 'l' ? 'left' : 'right'; g.fillText(k.lab, k.st === 'l' ? cx - w / 2 + pad : cx + w / 2 - pad, cz + d / 2 - 22);
      if (k.lab === 'command') { g.font = font(500, 26); g.fillText('⌘', k.st === 'l' ? cx + w / 2 - pad : cx - w / 2 + pad, cz - d / 2 + 26); }
      if (k.lab === 'option') { g.font = font(500, 24); g.fillText('⌥', k.st === 'l' ? cx + w / 2 - pad : cx - w / 2 + pad, cz - d / 2 + 26); } }
    else if (k.st[0] === 'a') { g.textAlign = 'center'; g.font = font(500, 18); g.fillText(k.lab, cx, cz + 1); }
    else if (k.st === 'id') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.beginPath(); g.roundRect(cx - w / 2 + 6, cz - d / 2 + 6, w - 12, d - 12, 10); g.stroke(); } }
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
}

// ── screen: mail client ───────────────────────────────────────────────
const C = { ink: '#14171c', ink2: '#2d333c', mute: '#8b929d', line: '#e7e9ed', side: '#1d2127', sideInk: '#e9edf2', sideMute: '#8f98a4', green: '#3f9a6e', greenHi: '#52b585', greenDn: '#2f7a55', chip: '#ecf7dc', chipLine: '#b8de86', chipInk: '#2e5a00' };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const MAIN = 440;                                           // width of the sidebar
// simple icons (3.5 px stroke, grey)
function icon(g, k, x, y, s = 1, col = C.mute, lw = 3.6) {
  g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath();
  if (k === 'inbox') { g.moveTo(-13, -2); g.lineTo(-9, -12); g.lineTo(9, -12); g.lineTo(13, -2); g.lineTo(13, 11); g.lineTo(-13, 11); g.closePath(); g.moveTo(-13, -2); g.lineTo(-5, -2); g.lineTo(-3, 3); g.lineTo(3, 3); g.lineTo(5, -2); g.lineTo(13, -2); g.stroke(); }
  else if (k === 'flag') { g.moveTo(-9, 13); g.lineTo(-9, -12); g.lineTo(9, -12); g.lineTo(5, -5); g.lineTo(9, 2); g.lineTo(-9, 2); g.stroke(); }
  else if (k === 'draft') { g.moveTo(-9, -13); g.lineTo(4, -13); g.lineTo(10, -7); g.lineTo(10, 13); g.lineTo(-9, 13); g.closePath(); g.moveTo(-4, -3); g.lineTo(5, -3); g.moveTo(-4, 3); g.lineTo(5, 3); g.moveTo(-4, 8); g.lineTo(2, 8); g.stroke(); }
  else if (k === 'sent') { g.moveTo(-13, -1); g.lineTo(13, -12); g.lineTo(5, 13); g.lineTo(0, 3); g.closePath(); g.moveTo(0, 3); g.lineTo(13, -12); g.stroke(); }
  else if (k === 'archive') { g.rect(-13, -11, 26, 7); g.moveTo(-11, -4); g.lineTo(-11, 12); g.lineTo(11, 12); g.lineTo(11, -4); g.moveTo(-4, 2); g.lineTo(4, 2); g.stroke(); }
  else if (k === 'trash') { g.moveTo(-12, -8); g.lineTo(12, -8); g.moveTo(-4, -8); g.lineTo(-4, -12); g.lineTo(4, -12); g.lineTo(4, -8); g.moveTo(-9, -8); g.lineTo(-7, 13); g.lineTo(7, 13); g.lineTo(9, -8); g.moveTo(-3, -3); g.lineTo(-3, 8); g.moveTo(3, -3); g.lineTo(3, 8); g.stroke(); }
  else if (k === 'clock') { g.arc(0, 0, 12, 0, 6.2832); g.moveTo(0, -7); g.lineTo(0, 0); g.lineTo(6, 4); g.stroke(); }
  else if (k === 'pencil') { g.moveTo(-11, 11); g.lineTo(-10, 5); g.lineTo(6, -11); g.lineTo(11, -6); g.lineTo(-5, 10); g.closePath(); g.moveTo(3, -8); g.lineTo(8, -3); g.stroke(); }
  else if (k === 'clip') { g.moveTo(6, -6); g.lineTo(-5, 5); g.arc(-1.5, 8.5, 5, 3.927, .785, true); g.lineTo(11, -2); g.arc(4, -9, 9.9, .785, 3.927, true); g.lineTo(-11, 2); g.stroke(); }
  else if (k === 'emoji') { g.arc(0, 0, 12, 0, 6.2832); g.moveTo(-6, 4); g.quadraticCurveTo(0, 10, 6, 4); g.stroke(); g.beginPath(); g.arc(-4.5, -3, 2, 0, 6.2832); g.arc(4.5, -3, 2, 0, 6.2832); g.fill(); }
  else if (k === 'link') { g.roundRect(-14, -5, 15, 10, 5); g.roundRect(-1, -5, 15, 10, 5); g.stroke(); }
  else if (k === 'image') { g.roundRect(-13, -10, 26, 20, 3); g.moveTo(-10, 7); g.lineTo(-3, -1); g.lineTo(2, 4); g.lineTo(5, 1); g.lineTo(10, 7); g.stroke(); g.beginPath(); g.arc(5, -4, 2.4, 0, 6.2832); g.fill(); }
  else if (k === 'list') { for (let i = 0; i < 3; i++) { g.moveTo(-4, -8 + i * 8); g.lineTo(12, -8 + i * 8); } g.stroke(); g.beginPath(); for (let i = 0; i < 3; i++) g.arc(-10, -8 + i * 8, 2.2, 0, 6.2832); g.fill(); }
  else if (k === 'olist') { for (let i = 0; i < 3; i++) { g.moveTo(-3, -8 + i * 8); g.lineTo(12, -8 + i * 8); } g.stroke(); g.font = font(700, 9); for (let i = 0; i < 3; i++) g.fillText(String(i + 1), -13, -5 + i * 8); }
  else if (k === 'search') { g.arc(-2, -2, 9, 0, 6.2832); g.moveTo(5, 5); g.lineTo(12, 12); g.stroke(); }
  else if (k === 'people') { g.arc(-5, -4, 5, 0, 6.2832); g.moveTo(-14, 11); g.quadraticCurveTo(-5, -1, 4, 11); g.stroke(); g.beginPath(); g.arc(7, -5, 4, 0, 6.2832); g.moveTo(6, 2); g.quadraticCurveTo(12, 2, 14, 10); g.stroke(); }
  else if (k === 'chev') { g.moveTo(-7, -3); g.lineTo(0, 4); g.lineTo(7, -3); g.stroke(); }
  else if (k === 'x') { g.moveTo(-8, -8); g.lineTo(8, 8); g.moveTo(8, -8); g.lineTo(-8, 8); g.stroke(); }
  else if (k === 'min') { g.moveTo(-8, 0); g.lineTo(8, 0); g.stroke(); }
  else if (k === 'max') { g.moveTo(-8, -2); g.lineTo(-8, -8); g.lineTo(-2, -8); g.moveTo(8, 2); g.lineTo(8, 8); g.lineTo(2, 8); g.moveTo(-8, -8); g.lineTo(-2, -2); g.moveTo(8, 8); g.lineTo(2, 2); g.stroke(); }
  else if (k === 'wifi') { for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(0, 8, 5 + i * 6, -2.4, -.74); g.stroke(); } g.beginPath(); g.arc(0, 8, 2, 0, 6.2832); g.fill(); }
  else if (k === 'battery') { g.roundRect(-14, -7, 25, 14, 3); g.stroke(); g.fillRect(-11, -4, 16, 8); g.fillRect(13, -3, 3, 6); }
  else if (k === 'plane') { g.moveTo(-12, -1); g.lineTo(12, -11); g.lineTo(4, 12); g.lineTo(1, 3); g.closePath(); g.fill(); }
  else if (k === 'check') { g.moveTo(-7, 0); g.lineTo(-2, 5); g.lineTo(8, -6); g.stroke(); }
  else if (k === 'reply') { g.moveTo(-3, -9); g.lineTo(-12, -1); g.lineTo(-3, 7); g.moveTo(-12, -1); g.lineTo(4, -1); g.quadraticCurveTo(12, -1, 12, 9); g.stroke(); }
  g.restore();
}
// placeholder text (grey words), deterministic; returns the words { x, y, w } line by line
function greek(seed, x0, y0, maxW, paras, lh = 50) {
  const R = rng(seed), words = []; let y = y0;
  for (const [nLines, last] of paras) { for (let l = 0; l < nLines; l++) { const lim = l === nLines - 1 ? maxW * last : maxW * (.9 + R() * .1); let x = x0;
      while (true) { const w = 40 + R() * 105; if (x + w > x0 + lim) break; words.push({ x, y, w }); x += w + 13; } y += lh; } y += lh * .5; }
  return words;
}
function cursor(g, x, y, s = 1) {   // mouse pointer arrow (white with a black outline, soft shadow)
  g.save(); g.translate(x, y); g.scale(2.0 * s, 2.0 * s); const path = () => { g.beginPath(); g.moveTo(0, 0); g.lineTo(0, 33); g.lineTo(8, 25.5); g.lineTo(13.5, 38); g.lineTo(19.5, 35.5); g.lineTo(14, 23.5); g.lineTo(24.5, 23.5); g.closePath(); };
  g.save(); g.translate(1.6, 2.4); path(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fill(); g.restore(); path(); g.fillStyle = '#ffffff'; g.fill(); g.lineWidth = 2.2; g.strokeStyle = '#0b0b0d'; g.lineJoin = 'round'; g.stroke(); g.restore();
}
// menu-bar clock per light state (text.clock overrides it)
const CLOCK = { hq_eve: 'Sun 9:47 PM', hq_cold: 'Thu 7:58 AM', hq_day: 'Tue 9:06 AM', hq_night: 'Wed 11:42 PM' };
// default texts of the mail client (neutral company memo); drawMail(..., text) overrides any of them
export const MAIL = { from: 'Office of the CEO', dept: 'Leadership', to: 'ALL EMPLOYEES', count: '2,400 people', subject: 'Company Update', attach: 'Update.pdf', date: 'Sun, 9:47 PM', time: '9:47 PM', clock: null };
let X = MAIL;
function menubar(g, W, clock) {
  g.fillStyle = '#e8e9ed'; g.fillRect(0, 0, W, 46); g.fillStyle = '#d3d5da'; g.fillRect(0, 45, W, 1);
  g.fillStyle = C.green; rr(g, 26, 12, 22, 22, 5); g.fill(); g.fillStyle = '#1b1e23'; g.font = font(800, 25); g.fillText('Mail', 66, 32);
  g.font = font(500, 24); let x = 140; for (const m of ['File', 'Edit', 'View', 'Mailbox', 'Message', 'Format', 'Window', 'Help']) { g.fillText(m, x, 32); x += g.measureText(m).width + 34; }
  g.font = font(600, 23); g.textAlign = 'right'; g.fillText(clock, W - 28, 32); g.textAlign = 'left'; const cw = g.measureText(clock).width;
  icon(g, 'battery', W - 70 - cw, 23, 1, '#1b1e23', 2.6); icon(g, 'wifi', W - 120 - cw, 22, 1, '#1b1e23', 3); icon(g, 'search', W - 165 - cw, 23, .9, '#1b1e23', 3);
}
function sidebar(g, H, sel) {
  g.fillStyle = C.side; g.fillRect(0, 46, MAIN, H - 46); g.fillStyle = '#2a2f37'; g.fillRect(MAIN - 2, 46, 2, H - 46);
  [['#ff5f57', 40], ['#febc2e', 76], ['#28c840', 112]].forEach(([c, x]) => { g.fillStyle = c; g.beginPath(); g.arc(x, 90, 12, 0, 6.2832); g.fill(); });
  // account: avatar (silhouette) and name
  const gr = g.createLinearGradient(40, 150, 120, 230); gr.addColorStop(0, '#8fd11a'); gr.addColorStop(1, '#4a7a00'); g.fillStyle = gr; g.beginPath(); g.arc(80, 190, 40, 0, 6.2832); g.fill();
  g.save(); g.beginPath(); g.arc(80, 190, 40, 0, 6.2832); g.clip(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(80, 178, 15, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(80, 228, 30, 24, 0, 0, 6.2832); g.fill(); g.restore();
  g.fillStyle = C.sideInk; fitText(g, X.from, 140, 184, MAIN - 160, 700, 30); g.fillStyle = C.sideMute; g.font = font(500, 23); g.fillText(X.dept, 140, 220);
  rr(g, 28, 270, MAIN - 56, 78, 18); g.fillStyle = '#2b3139'; g.fill(); icon(g, 'pencil', 76, 309, 1.05, C.sideInk); g.fillStyle = C.sideInk; g.font = font(700, 28); g.fillText('New Message', 112, 319);
  const F = [['inbox', 'Inbox', '128'], ['flag', 'Flagged', ''], ['draft', 'Drafts', sel === 'Sent' ? '' : '1'], ['sent', 'Sent', ''], ['clock', 'Scheduled', ''], ['archive', 'Archive', ''], ['trash', 'Trash', '']];
  F.forEach(([ic, name, n], i) => { const y = 420 + i * 70, on = name === sel;
    if (on) { rr(g, 18, y - 32, MAIN - 36, 62, 14); g.fillStyle = '#31401f'; g.fill(); rr(g, 18, y - 32, 7, 62, 3.5); g.fillStyle = C.green; g.fill(); }
    icon(g, ic, 66, y, 1, on ? '#b7ef62' : C.sideMute, 3.4); g.fillStyle = on ? '#e6ffc2' : C.sideInk; g.font = font(on ? 700 : 600, 28); g.fillText(name, 104, y + 10);
    if (n) { g.font = font(700, 22); const w = g.measureText(n).width + 24; rr(g, MAIN - 40 - w, y - 16, w, 32, 16); g.fillStyle = name === 'Inbox' ? '#3a414c' : '#4b5a33'; g.fill(); g.fillStyle = C.sideInk; g.fillText(n, MAIN - 28 - w, y + 8); } });
  g.fillStyle = '#69727e'; g.font = font(700, 20); g.fillText('L A B E L S', 32, 950);
  [['#3b82f6', 'Board'], ['#f59e0b', 'Investors'], ['#ef4444', 'Press'], ['#a855f7', 'Personal']].forEach(([c, n], i) => { const y = 1000 + i * 52; g.fillStyle = c; g.beginPath(); g.arc(46, y - 8, 8, 0, 6.2832); g.fill(); g.fillStyle = '#c3cad3'; g.font = font(600, 25); g.fillText(n, 70, y); });
  g.fillStyle = '#69727e'; g.font = font(600, 19); g.fillText('12.4 GB of 50 GB used', 32, 1236); rr(g, 32, 1248, MAIN - 64, 8, 4); g.fillStyle = '#353b44'; g.fill(); rr(g, 32, 1248, (MAIN - 64) * .25, 8, 4); g.fillStyle = C.green; g.fill();
}
const BODY = [[1, .16], [3, .66], [2, .74], [1, .42], [1, .2]];   // paragraphs: [number of lines, length of the last line]
const SEND = { x: 488, y: 1138, w: 300, h: 96 };                  // SEND button (canvas px)
const CUR0 = [1420, 905], CUR1 = [SEND.x + 120, SEND.y + 52];     // pointer: from (end of the text) and to (SEND)
function drawCompose(g, W, H, e, t, clock) {
  menubar(g, W, clock); sidebar(g, H, 'Drafts'); g.fillStyle = '#eef0f3'; g.fillRect(MAIN, 46, W - MAIN, H - 46);
  const X0 = MAIN + 50, XL = 640, hl = y => { g.fillStyle = C.line; g.fillRect(X0, y, W - X0 - 40, 2); };
  g.fillStyle = C.ink; g.font = font(800, 44); g.fillText('New Message', X0, 116); icon(g, 'min', W - 190, 102); icon(g, 'max', W - 130, 102); icon(g, 'x', W - 70, 102);
  hl(152);
  g.fillStyle = C.mute; g.font = font(600, 30); g.fillText('From', X0, 205); g.fillStyle = C.ink2; g.font = font(600, 30); g.fillText(X.from, XL, 205); icon(g, 'chev', XL + g.measureText(X.from).width + 26, 196, 1, C.mute); hl(236);
  g.fillStyle = C.mute; g.font = font(600, 30); g.fillText('To', X0, 296);
  { g.font = font(800, 29); const tw = g.measureText(X.to).width, w = tw + 98; rr(g, XL - 6, 258, w, 56, 28); g.fillStyle = C.chip; g.fill(); g.lineWidth = 2.5; g.strokeStyle = C.chipLine; g.stroke();
    g.fillStyle = C.green; g.beginPath(); g.arc(XL + 26, 286, 21, 0, 6.2832); g.fill(); icon(g, 'people', XL + 26, 287, .78, '#ffffff', 3.4); g.fillStyle = C.chipInk; g.fillText(X.to, XL + 58, 297);
    g.fillStyle = C.mute; g.font = font(600, 25); g.fillText(X.count, XL + w + 18, 295); }
  g.fillStyle = C.mute; g.font = font(600, 28); g.fillText('Cc   Bcc', W - 230, 296); hl(334);
  g.fillStyle = C.mute; g.font = font(600, 30); g.fillText('Subject', X0, 392); g.fillStyle = C.ink; fitText(g, X.subject, XL, 393, W - XL - 80, 800, 38); hl(424);
  // formatting bar
  g.fillStyle = '#6f7782'; g.font = font(600, 30); g.fillText('Aa', X0 + 2, 478); g.font = font(800, 31); g.fillText('B', X0 + 82, 479); g.font = 'italic 600 31px CapFont, Helvetica'; g.fillText('I', X0 + 138, 479); g.font = font(600, 31); g.fillText('U', X0 + 180, 479); g.fillRect(X0 + 180, 486, 24, 3);
  g.fillStyle = C.line; g.fillRect(X0 + 236, 450, 2, 40); icon(g, 'list', X0 + 282, 468, 1, '#6f7782', 3.2); icon(g, 'olist', X0 + 346, 468, 1, '#6f7782', 3.2); g.fillStyle = C.line; g.fillRect(X0 + 394, 450, 2, 40);
  icon(g, 'link', X0 + 440, 468, 1, '#6f7782', 3.2); icon(g, 'image', X0 + 506, 468, 1, '#6f7782', 3.2); icon(g, 'emoji', X0 + 570, 468, 1, '#6f7782', 3.2); g.fillStyle = '#f0f1f4'; g.fillRect(X0, 504, W - X0 - 40, 2);
  // body: words appear as they are typed (typed 0 -> 1), text caret after the last word
  const words = greek(41, X0, 560, W - X0 - 170, BODY, 42), nW = Math.round(clamp(e.typed) * words.length);
  g.fillStyle = '#69727f'; for (let i = 0; i < nW; i++) { const w = words[i]; rr(g, w.x, w.y - 13, w.w, 13, 6.5); g.fill(); }
  if (e.mode === 'compose' && (nW < words.length || Math.floor(t * 2.2) % 2 === 0)) { const w = words[Math.max(0, nW - 1)], cx = nW ? w.x + w.w + 9 : X0, cy = nW ? w.y : words[0].y; g.fillStyle = '#1e5bff'; g.fillRect(cx, cy - 32, 4, 42); }
  // attachment
  { const y = 1004; rr(g, X0, y, 430, 84, 16); g.fillStyle = '#e9ebef'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#e1e4e9'; g.stroke(); rr(g, X0 + 20, y + 14, 44, 56, 7); g.fillStyle = '#e5484d'; g.fill();
    g.fillStyle = '#ffffff'; g.font = font(800, 15); g.fillText('PDF', X0 + 27, y + 50); g.fillStyle = C.ink2; g.font = font(700, 27); g.fillText(X.attach, X0 + 84, y + 38); g.fillStyle = C.mute; g.font = font(600, 22); g.fillText('148 KB', X0 + 84, y + 68); icon(g, 'x', X0 + 396, y + 42, .7, C.mute); }
  g.fillStyle = C.line; g.fillRect(MAIN, 1112, W - MAIN, 2);
  // SEND button: hover (pointer over it), press, sending
  const hov = e.mode === 'aim' ? clamp((e.cursor - .82) / .12) : (e.mode === 'press' || e.mode === 'sending') ? 1 : 0, pr = e.press || 0, sending = e.mode === 'sending';
  { const s = 1 - pr * .045, w = SEND.w * s, h = SEND.h * s, x = SEND.x + (SEND.w - w) / 2, y = SEND.y + (SEND.h - h) / 2;
    if (!pr) { rr(g, x, y + 6, w, h, 22); g.fillStyle = 'rgba(60,90,0,.22)'; g.fill(); }
    rr(g, x, y, w, h, 22); g.fillStyle = sending ? C.greenDn : pr > .25 ? C.greenDn : hov > .5 ? C.greenHi : C.green; g.fill();
    if (!sending) { g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x + w - 74 * s, y + 14, 2, h - 28); icon(g, 'chev', x + w - 38 * s, y + h / 2 + 1, 1.05, '#ffffff', 4); }
    g.fillStyle = '#ffffff';
    if (sending) { g.save(); g.translate(x + 50, y + h / 2); g.rotate(e.prog * 9); g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(0, 0, 17, 0, 6.2832); g.stroke(); g.strokeStyle = '#ffffff'; g.beginPath(); g.arc(0, 0, 17, 0, 1.9); g.stroke(); g.restore();
      g.font = font(800, 32); g.fillText('Sending…', x + 86, y + h / 2 + 12); }
    else { icon(g, 'plane', x + 52, y + h / 2, 1.25, '#ffffff'); g.font = font(900, 40 * s); g.fillText('SEND', x + 92, y + h / 2 + 14); } }
  icon(g, 'clip', SEND.x + SEND.w + 70, SEND.y + 48, 1.15, '#6f7782', 3.4); icon(g, 'emoji', SEND.x + SEND.w + 140, SEND.y + 48, 1.15, '#6f7782', 3.2); icon(g, 'clock', SEND.x + SEND.w + 210, SEND.y + 48, 1.15, '#6f7782', 3.2); icon(g, 'trash', W - 80, SEND.y + 48, 1.15, '#6f7782', 3.2);
  if (sending) { g.fillStyle = '#e6eadf'; g.fillRect(MAIN, 150, W - MAIN, 6); g.fillStyle = C.green; g.fillRect(MAIN, 150, (W - MAIN) * clamp(e.prog), 6); }
  // mouse pointer: hidden while typing, then moves from the end of the text to SEND
  if (e.mode !== 'compose') { const k = clamp(e.cursor), cx = CUR0[0] + (CUR1[0] - CUR0[0]) * k, cy = CUR0[1] + (CUR1[1] - CUR0[1]) * k + Math.sin(k * Math.PI) * -60;
    if (pr > 0) { g.strokeStyle = `rgba(118,185,0,${.55 * (1 - pr * .3)})`; g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, 20 + pr * 46, 0, 6.2832); g.stroke(); }
    cursor(g, cx, cy, 1 - pr * .1); }
}
function drawSent(g, W, H, e, t, clock, ts) {
  menubar(g, W, clock); sidebar(g, H, 'Sent');
  const LX = MAIN, LW2 = 700, RX = MAIN + LW2; g.fillStyle = '#e6e9ed'; g.fillRect(LX, 46, LW2, H - 46); g.fillStyle = '#eef0f3'; g.fillRect(RX, 46, W - RX, H - 46); g.fillStyle = C.line; g.fillRect(RX, 46, 2, H - 46);
  g.fillStyle = C.ink; g.font = font(800, 44); g.fillText('Sent', LX + 40, 116); g.fillStyle = C.mute; g.font = font(600, 23); g.fillText('2,417 messages', LX + 40, 150); icon(g, 'search', LX + LW2 - 56, 102, 1.1, C.mute);
  const items = [[X.to, X.subject, X.time, 1], ['Board of Directors', 'Re: Thursday agenda', '6:12 PM', 0], ['Legal', 'Re: Release draft', '4:58 PM', 0], ['Executive Staff', 'Monday sync', 'Fri', 0], ['Communications', 'Keynote remarks v4', 'Fri', 0], ['Investor Relations', 'Q3 call follow-up', 'Thu', 0]];
  items.forEach(([to, sub, tm, on], i) => { const y = 176 + i * 162;
    if (on) { rr(g, LX + 14, y, LW2 - 28, 150, 16); g.fillStyle = '#e9f6d6'; g.fill(); rr(g, LX + 14, y, 7, 150, 3.5); g.fillStyle = C.green; g.fill(); }
    g.fillStyle = on ? C.ink : '#3d444e'; g.font = font(on ? 800 : 700, 29); g.fillText('To: ' + to, LX + 44, y + 46); g.fillStyle = C.mute; g.font = font(600, 22); g.textAlign = 'right'; g.fillText(tm, LX + LW2 - 40, y + 44); g.textAlign = 'left';
    g.fillStyle = on ? C.ink2 : '#5a626d'; g.font = font(on ? 700 : 600, 26); g.fillText(sub, LX + 44, y + 86); if (on) icon(g, 'clip', LX + LW2 - 60, y + 80, .9, C.mute, 3);
    const R = rng(90 + i); g.fillStyle = '#c3c8cf'; let x = LX + 44; while (x < LX + LW2 - 120) { const w = 30 + R() * 90; rr(g, x, y + 108, w, 13, 6.5); g.fill(); x += w + 12; }
    if (!on) { g.fillStyle = '#e8eaee'; g.fillRect(LX + 40, y + 154, LW2 - 80, 2); } });
  // reading pane: the sent message
  const X0 = RX + 54; g.fillStyle = C.ink; fitText(g, X.subject, X0, 124, W - X0 - 60, 800, 42);
  icon(g, 'reply', W - 160, 104, 1.1, C.mute); icon(g, 'trash', W - 90, 104, 1.1, C.mute); g.fillStyle = C.line; g.fillRect(X0, 160, W - X0 - 40, 2);
  { const gr = g.createLinearGradient(X0, 190, X0 + 66, 256); gr.addColorStop(0, '#8fd11a'); gr.addColorStop(1, '#4a7a00'); g.fillStyle = gr; g.beginPath(); g.arc(X0 + 33, 222, 33, 0, 6.2832); g.fill();
    g.save(); g.beginPath(); g.arc(X0 + 33, 222, 33, 0, 6.2832); g.clip(); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.arc(X0 + 33, 213, 12, 0, 6.2832); g.fill(); g.beginPath(); g.ellipse(X0 + 33, 253, 25, 20, 0, 0, 6.2832); g.fill(); g.restore();
    g.fillStyle = C.ink; g.font = font(800, 29); g.fillText(X.from, X0 + 86, 212); g.fillStyle = C.mute; g.font = font(600, 24); g.fillText('to', X0 + 86, 250);
    g.font = font(800, 23); const tw = g.measureText(X.to).width; rr(g, X0 + 116, 226, tw + 30, 36, 18); g.fillStyle = C.chip; g.fill(); g.fillStyle = C.chipInk; g.fillText(X.to, X0 + 131, 252);
    g.fillStyle = C.mute; g.font = font(600, 22); g.textAlign = 'right'; g.fillText(X.date, W - 50, 212); g.textAlign = 'left'; }
  const words = greek(41, X0, 340, W - X0 - 150, BODY, 46); g.fillStyle = '#69727f'; for (const w of words) { rr(g, w.x, w.y - 13, w.w, 13, 6.5); g.fill(); }
  { const y = 866; rr(g, X0, y, 430, 84, 16); g.fillStyle = '#e9ebef'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#e1e4e9'; g.stroke(); rr(g, X0 + 20, y + 14, 44, 56, 7); g.fillStyle = '#e5484d'; g.fill();
    g.fillStyle = '#ffffff'; g.font = font(800, 15); g.fillText('PDF', X0 + 27, y + 50); g.fillStyle = C.ink2; g.font = font(700, 27); g.fillText(X.attach, X0 + 84, y + 38); g.fillStyle = C.mute; g.font = font(600, 22); g.fillText('148 KB', X0 + 84, y + 68); }
  // 'Message sent' toast (slides in, disappears after about 2.6 s) and the pointer that stayed where the button was
  const a = clamp(ts / .12) * clamp((2.9 - ts) / .3);
  if (a > 0) { const y = 1124 + (1 - ease(clamp(ts / .16))) * 40; g.globalAlpha = a; rr(g, 640, y + 8, 820, 104, 22); g.fillStyle = 'rgba(0,0,0,.25)'; g.fill(); rr(g, 640, y, 820, 104, 22); g.fillStyle = '#1b1f25'; g.fill();
    g.fillStyle = C.green; g.beginPath(); g.arc(700, y + 52, 26, 0, 6.2832); g.fill(); icon(g, 'check', 700, y + 53, 1.25, '#ffffff', 5); g.fillStyle = '#ffffff'; g.font = font(800, 33); g.fillText('Message sent', 746, y + 64);
    g.fillStyle = '#a6e04a'; g.font = font(800, 30); g.fillText('Undo', 1090, y + 63); g.fillStyle = '#c3c9d1'; g.font = font(600, 28); g.fillText('View message', 1210, y + 63); g.globalAlpha = 1;
    cursor(g, CUR1[0], CUR1[1], .9); }
}
export function drawMail(g, W, H, e, t, state, ts = 9, text = null) { X = text ? { ...MAIL, ...text } : MAIL; g.save(); g.scale(W / SW, H / SH); const clock = X.clock || CLOCK[String(state).replace('_in', '')] || CLOCK.hq_eve; e.mode === 'sent' ? drawSent(g, SW, SH, e, t, clock, ts) : drawCompose(g, SW, SH, e, t, clock); g.restore(); }

// ── geometry ─────────────────────────────────────────────────────────────
export function buildLaptop(ctx, { scr = { x: 0, y: .1326, z: 0 }, accent = '#3f9a6e', text = null } = {}) {
  const LP = new THREE.Group(); LP.name = 'laptop';
  // placement: hinge and base are derived from the wanted screen centre
  const zs = .0005, hs = CHIN + SCR_H / 2, cT = Math.cos(TILT), sT = Math.sin(TILT);
  const hinge = new THREE.Vector3(0, BH + .0005, -BD / 2 - .0008), dc = new THREE.Vector3(0, hinge.y + hs * cT + zs * sT, hinge.z - hs * sT + zs * cT);
  LP.position.set(scr.x - dc.x, scr.y - dc.y, scr.z - dc.z);                   // position of the base in the parent frame (y = bottom face of the body)
  const alu = metal('#c6cacf', { rough: .4, metal: .82, brushed: true, rep: 10, ns: .18 }), aluDark = metal('#3b3e43', { rough: .42, metal: .6 }), black = mat('#0d0e10', .55), keyM = mat('#1d1e21', .58);
  const glassBlack = new THREE.MeshStandardMaterial({ color: '#08090b', roughness: .22, metalness: 0, envMapIntensity: 1.1 }), rubber = mat('#151517', .85);
  // base with the keyboard well (hole) and bevelled edges
  const kbc = KB_Z0 + KB_D / 2, base = rrect(BW, BD, BR); base.holes.push(rrect(KB_W + .0032, KB_D + .0032, .0032, new THREE.Path(), 0, kbc));
  mesh(slab(base, BH, .0017, { seg: 3, curve: 10 }), alu, LP);
  mesh(new THREE.ShapeGeometry(rrect(KB_W + .004, KB_D + .004, .003), 6).rotateX(-Math.PI / 2).translate(0, BH - .0009, kbc), black, LP);       // black keyboard well (floor)
  const keys = keyRects(), kg = keys.map(k => slab(rrect(k.w, k.d, Math.min(.0019, k.d / 2.5)), .0013, .00034, { seg: 1, curve: 3 }).translate(k.x, BH - .0009, k.z));
  merged(kg, keyM, LP);
  { const leg = canvasTex(2048, Math.round(2048 * KB_D / KB_W), (g, W, H) => drawLegends(g, W, H, keys)); leg.anisotropy = 8;
    const lm = new THREE.MeshStandardMaterial({ map: leg, color: '#b9bdc3', roughness: .6, alphaTest: .35 }), lp = new THREE.Mesh(new THREE.PlaneGeometry(KB_W, KB_D), lm); lp.rotation.x = -Math.PI / 2; lp.position.set(0, BH - .0009 + .0013 + .00006, kbc); lp.receiveShadow = true; LP.add(lp); }
  // touchpad: glass in the body colour with a thin gap
  const tpz = KB_Z0 + KB_D + .0102 + .046; mesh(slab(rrect(.1528, .0948, .0078), .0003, 0).translate(0, BH - .0001, tpz), black, LP, { cast: false });
  mesh(slab(rrect(.1515, .0935, .0072), .0004, .00012, { seg: 1 }).translate(0, BH - .00005, tpz), metal('#b6babf', { rough: .34, metal: .45 }), LP, { cast: false });
  // speakers: perforation (holes through alphaTest)
  { const pt = canvasTex(128, 768, (g, W, H) => { g.clearRect(0, 0, W, H); g.fillStyle = '#ffffff'; for (let y = 10; y < H - 6; y += 13) for (let x = 12 + ((y / 13) % 2) * 6.5; x < W - 8; x += 13) { g.beginPath(); g.arc(x, y, 3.6, 0, 6.2832); g.fill(); } });
    const pm = new THREE.MeshStandardMaterial({ map: pt, color: '#0c0d0f', roughness: .7, alphaTest: .4 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(.0172, KB_D), pm); p.rotation.x = -Math.PI / 2; p.position.set(s * (KB_W / 2 + .0137), BH + .00004, kbc); LP.add(p); } }
  // thumb notch at the front edge, ports on the sides, feet
  mesh(new THREE.CylinderGeometry(.012, .012, .0004, 32, 1, false, 0, Math.PI).rotateY(Math.PI / 2).translate(0, BH + .00002, BD / 2), mat('#9da1a7', .45, { metalness: .6 }), LP, { cast: false });
  const ports = []; for (const [s, list] of [[-1, [[.068, .0085, .0034], [.045, .0084, .0027], [.028, .0084, .0027], [-.072, .004, .004]]], [1, [[.07, .0084, .0027], [.04, .0145, .0046], [-.035, .024, .0013]]]])
    for (const [z, w, h] of list) ports.push(slab(rrect(.004, w, Math.min(w, h) / 2.1), h, 0).translate(s * (BW / 2 - .0019), BH * .45 - h / 2, z));
  merged(ports, mat('#050506', .6), LP, { cast: false });
  merged([[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([sx, zParam]) => new THREE.CylinderGeometry(.0058, .0062, .0021, 20).translate(sx * (BW / 2 - .03), -.00105, zParam * (BD / 2 - .028))), rubber, LP);
  // lid: aluminium shell, black glass, display, camera; hinge (dark cylinder)
  const lid = new THREE.Group(); lid.name = 'lid'; lid.position.copy(hinge); lid.rotation.x = -TILT; LP.add(lid);
  mesh(slab(rrect(LW, LH, .0105), LT, .0012, { seg: 2, curve: 10 }).rotateX(-Math.PI / 2).translate(0, LH / 2, 0), alu, lid);
  mesh(new THREE.ShapeGeometry(rrect(LW - .0021, LH - .0021, .0094), 10).translate(0, LH / 2, .00012), glassBlack, lid, { cast: false });
  const st = canvasTex(SW, SH, (g, w, h) => drawMail(g, w, h, mailState(0, null), 0, 'hq_eve', 9, text)); st.anisotropy = 16;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCR_W, SCR_H), ctx.screenMaterial(st, { gain: .97 })); screen.position.set(0, hs, zs); screen.name = 'screen'; lid.add(screen);
  mesh(new THREE.CircleGeometry(.00125, 20).translate(0, LH - .0062, .0003), mat('#1d2228', .3), lid, { cast: false }); mesh(new THREE.CircleGeometry(.0006, 16).translate(0, LH - .0062, .00034), mat('#020203', .2), lid, { cast: false });
  mesh(new THREE.CylinderGeometry(.0042, .0042, .236, 24).rotateZ(Math.PI / 2).translate(0, .0012, -.0026), aluDark, lid);
  // back of the lid: round vinyl sticker in the accent colour (slightly raised) with a thin lighter rim
  { const sg = new THREE.CylinderGeometry(.026, .026, .00035, 48).rotateX(Math.PI / 2); mesh(sg.translate(.058, .132, -LT - .00018), mat(accent, .5), lid);
    mesh(new THREE.RingGeometry(.0205, .0222, 48).rotateY(Math.PI).translate(.058, .132, -LT - .00037), mat('#a6dd3c', .5), lid, { cast: false }); }
  LP.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  return { group: LP, lid, screen, tex: st, hinge, portL: new THREE.Vector3(-BW / 2, BH * .45, .045), keys, size: { w: BW, d: BD, h: BH } };
}

// standalone laptop: base at o.origin (world, on a desk top), o.rot; o.sendAt = click time (s) of the SEND animation, null = a finished draft; o.text = mail texts
export async function build(ctx, o = {}) {
  const { capFont } = await import('../sets/hq_kit.js'); await capFont();
  const g = new THREE.Group(); g.name = 'office_laptop'; ctx.scene.add(g); const org = o.origin || [0, 0, 0];
  const lap = buildLaptop(ctx, { accent: o.accent, text: o.text }); lap.group.position.set(0, 0, 0); g.add(lap.group);
  g.position.set(org[0], org[1] || 0, org[2]); g.rotation.y = o.rot || 0; g.updateMatrixWorld(true);
  let sendAt = o.sendAt ?? null, text = o.text || null, last = '';
  const api = { group: g, laptop: lap,
    set(s = {}) { if ('sendAt' in s) sendAt = s.sendAt; if ('text' in s) text = s.text; last = ''; },
    update(t) { const e = mailState(t, sendAt), ts = sendAt == null ? 9 : t - (sendAt + .5), st = (ctx.state() || 'hq_eve').split('_in')[0];
      const k = [e.mode, Math.round(e.typed * 120), Math.round(e.cursor * 60), Math.round((e.press || 0) * 20), Math.round((e.prog || 0) * 30), e.mode === 'compose' ? Math.floor(t * 2.2) % 2 : 0, e.mode === 'sent' ? Math.round(clamp(ts, -1, 3.5) * 30) : 0, st].join('|');
      if (k !== last) { last = k; drawMail(lap.tex.image.getContext('2d'), SW, SH, e, t, st, ts, text); lap.tex.needsUpdate = true; } } };
  api.update(0); return api;
}
