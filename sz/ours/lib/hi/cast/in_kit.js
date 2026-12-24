// cast/in_kit.js (Cons & Coins, on the Segment Zero engine): drawing helpers for the channel's Indian cast (cast/in_*.js, collected in cast/cast_in.js).
// Part 1 is copied from the pack's cast/costumes_civil.js, where these helpers are not exported (the pack copies them between its own costume files the same way);
// keep it as shipped. Part 2 is ours: skin tones, bare hands and feet, turban, gamcha, jewellery, borders. The rig (cast/figure.js) is never touched.
// Copied into an episode by: node ../ours/tools/add-ours.mjs <slug>. Rules for a costume: sz/ours/CHARACTER_STANDARD.md.
import { egg, exOf } from './costumes.js';
export { egg, exOf };

// ═══ part 1: the pack's helpers (cast/costumes_civil.js, unchanged) ═══════════════════════════════════════════════
export const OUT = '#1d1722', TAU = Math.PI * 2, HP = Math.PI / 2;
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
export const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
export const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
export const LWH = Hd => 2.2 * Hd.wOut / Hd.R;
export const yawOf = Hd => Math.atan2(Hd.fx, Hd.fz);
export const lightH = Hd => [Hd.l2[0] * Hd.ux[0] + Hd.l2[1] * Hd.ux[1], Hd.l2[0] * Hd.uy[0] + Hd.l2[1] * Hd.uy[1]];
export const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
export const BRASS = '#d9a540', BRASSD = '#7a5418', GOLD = '#e2b24a', GOLDD = '#8a6418', SILV = '#d3d8de', SILVD = '#7d848d', WHT = '#f8f6f1', RED = '#c8283a';

// ═══ drawing helpers (copied from cast/costumes.js, where they are not exported) ═════════════════════════════════════
export function furPath(c, cx, cy, rx, ry, rot, n, amp, seed = 1, sharp = .45) {
  const cr = Math.cos(rot), sr = Math.sin(rot), P = (a, s) => { const x = Math.cos(a) * rx * s, y = Math.sin(a) * ry * s; return [cx + x * cr - y * sr, cy + x * sr + y * cr]; };
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, h = 1 + amp * (.55 + .9 * hash(seed * 13.7 + i)), m = P((a0 + a1) / 2, h), q0 = P(a0 + (a1 - a0) * .3, 1 + (h - 1) * sharp), q1 = P(a0 + (a1 - a0) * .7, 1 + (h - 1) * sharp), p1 = P(a1, 1);
    if (!i) { const p0 = P(a0, 1); c.moveTo(p0[0], p0[1]); }
    c.quadraticCurveTo(q0[0], q0[1], m[0], m[1]); c.quadraticCurveTo(q1[0], q1[1], p1[0], p1[1]);
  }
  c.closePath();
}
export function merged(c, paths, fill, lw) { c.lineJoin = 'round'; for (const p of paths) { p(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } for (const p of paths) { p(); c.fillStyle = fill; c.fill(); } }
// headwear frame for deco: P(x, y) in R units (x along the brim's major axis, y along the hat axis from the head centre), surface S(u, phi), crown, ring, arc, ribs, shade
export function hatFrame(A, o0, c) {
  const { C, mj, R, ang, k, e1, Hd } = A, kk = (Hd.el >= -.05 ? 1 : -1) * k;
  const dE = e1 - (o0.e0 + o0.h), o = dE ? { ...o0, e0: o0.e0 + dE } : o0;
  const P = (x, y) => { const q = C(y); return [q[0] + mj[0] * R * x, q[1] + mj[1] * R * x]; };
  const rAt = y => lerp(o.r0, o.r1, clamp((y - o.e0) / o.h));
  const S = (u, ph, ys = o.e0, U1 = .5) => { let r, y; if (u <= U1) { y = lerp(ys, e1, u / U1); r = rAt(y); } else { const b = (u - U1) / (1 - U1) * HP; r = o.r1 * Math.cos(b); y = e1 + o.r1 * (o.dome || 0) * Math.sin(b); } return P(r * Math.sin(ph), y - kk * r * Math.cos(ph)); };
  const ell = (e, rad, q) => { const [x, y] = C(e); c.moveTo(x + mj[0] * rad * R, y + mj[1] * rad * R); c.ellipse(x, y, rad * R, rad * R * q, ang, 0, TAU); };
  const quad = (ea, ra, eb, rb) => { const a = C(ea), b = C(eb); c.moveTo(a[0] - mj[0] * ra * R, a[1] - mj[1] * ra * R); c.lineTo(a[0] + mj[0] * ra * R, a[1] + mj[1] * ra * R); c.lineTo(b[0] + mj[0] * rb * R, b[1] + mj[1] * rb * R); c.lineTo(b[0] - mj[0] * rb * R, b[1] - mj[1] * rb * R); c.closePath(); };
  const crown = () => { c.beginPath(); ell(o.e0, o.r0, k); quad(o.e0, o.r0, e1, o.r1); ell(e1, o.r1, Math.max(k, o.dome || 0)); };
  const ring = (y0, y1, s0, s1 = s0) => { const r0 = rAt(y0) * s0, r1 = rAt(y1) * s1; c.beginPath();
    for (let i = 0; i <= 28; i++) { const ph = -HP + Math.PI * i / 28, p = P(r0 * Math.sin(ph), y0 - kk * r0 * Math.cos(ph)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
    for (let i = 28; i >= 0; i--) { const ph = -HP + Math.PI * i / 28, p = P(r1 * Math.sin(ph), y1 - kk * r1 * Math.cos(ph)); c.lineTo(p[0], p[1]); } c.closePath(); };
  const arc = (y, s, a0 = -HP, a1 = HP) => { const r = rAt(y) * s; c.beginPath(); for (let i = 0; i <= 24; i++) { const ph = lerp(a0, a1, i / 24), p = P(r * Math.sin(ph), y - kk * r * Math.cos(ph)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
  const al = yawOf(Hd);
  const ribs = (y0, y1, s0, s1, n, lw, col, off = 0) => { const r0 = rAt(y0) * s0, r1 = rAt(y1) * s1; c.strokeStyle = col; c.lineCap = 'round';
    for (let j = 0; j < n; j++) { const a = wrap((j + off) / n * TAU + al), ca = Math.cos(a); if (ca < .05) continue; const p = P(r0 * Math.sin(a), y0 - kk * r0 * ca), q = P(r1 * Math.sin(a), y1 - kk * r1 * ca);
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = R * lw * (.3 + .7 * ca); c.stroke(); } };
  const sd = Math.sign(Hd.l2[0] * mj[0] + Hd.l2[1] * mj[1]) || 1;
  const shade = (y, w = 1.15, a = .36) => { const [mx, my] = C(y), g = c.createLinearGradient(mx - mj[0] * sd * R * w, my - mj[1] * sd * R * w, mx + mj[0] * sd * R * w, my + mj[1] * sd * R * w);
    g.addColorStop(0, `rgba(36,16,52,${a})`); g.addColorStop(.45, 'rgba(36,16,52,0)'); g.addColorStop(.82, 'rgba(255,244,222,.16)'); g.addColorStop(1, `rgba(36,16,52,${a * .3})`); return g; };
  const fx = Hd.fx;
  return { P, S, rAt, crown, ring, arc, ribs, shade, kk, al, fx, sd, kx: 1 - .3 * Math.abs(fx), lw: Hd.wOut * 2.2, vis: clamp(1 - Hd.back * 1.6), R, C, mj, ang, e1, Hd, o, dE };
}
export const button = (B, ph, v, r = .017, col = BRASS, dk = BRASSD) => B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = .006; c.strokeStyle = dk; c.stroke();
  c.beginPath(); c.arc(-r * .3, r * .3, r * .32, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); });
export function nape(Hd, col, y = -.3, o = {}) {
  if (Hd.back < .02) return; const { top = 1.3, jag = .06, seed = 1.3, colL } = o;
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, top); c.lineTo(1.2, top); for (let i = 0; i <= 12; i++) { const x = 1.2 - 2.4 * i / 12; c.lineTo(x, y - jag * Math.abs(Math.sin(i * seed))); }
    c.lineTo(-1.2, top); c.closePath(); c.fillStyle = col; c.fill();
    if (colL) { c.globalAlpha = Hd.back * .6; c.strokeStyle = colL; c.lineWidth = .04; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = -.6 + i * .24, y0 = Math.min(top, .9) - .15; c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + .06, (y0 + y) / 2, x - .02, y + .1); c.stroke(); } }
    c.globalAlpha = 1; });
}
export const hatFront = (F, y, dx = 0) => F.P((dx * F.kx) + .45 * F.fx, y - F.kk * F.rAt(y) * .95);
export function visor(c, F, col, bw = .62, dd = .15, trim) {
  const { o } = F, bx = .55 * F.fx, w = bw * (1 - .22 * Math.abs(F.fx)), edgeY = x => o.e0 - F.kk * o.r0 * Math.sqrt(Math.max(0, 1 - (x / o.r0) ** 2)), yb0 = edgeY(clamp(bx, -o.r0, o.r0));
  const pts = []; for (let i = 0; i <= 20; i++) { const th = Math.PI + Math.PI * i / 20; pts.push(F.P(bx + w * Math.cos(th), yb0 + .01 + dd * Math.sin(th))); }
  for (let i = 20; i >= 0; i--) { const x = bx - w + 2 * w * i / 20; pts.push(F.P(x, Math.abs(x) < o.r0 ? edgeY(x) + .02 : o.e0)); }
  poly(c, pts); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = F.Hd.wOut * 1.1; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  poly(c, Array.from({ length: 13 }, (_, i) => { const th = Math.PI * 1.15 + Math.PI * .7 * i / 12; return F.P(bx + w * .82 * Math.cos(th), yb0 + .01 + dd * .62 * Math.sin(th)); }));
  c.lineWidth = F.R * (trim ? .04 : .025); c.strokeStyle = trim || 'rgba(255,255,255,.2)'; c.stroke();
}
export function fuzz(Hd, parts, col, strand) {
  Hd.frame(c => { const P = parts.map(([x, y, rx, ry, rot, n, amp, seed]) => () => furPath(c, x, y, rx, ry, rot, n, amp, seed)); merged(c, P, col, LWH(Hd));
    const [lx, ly] = lightH(Hd); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); const g = c.createLinearGradient(lx * .6, ly * .6, -lx * .6, -ly * .6); g.addColorStop(0, 'rgba(255,250,240,.12)'); g.addColorStop(1, 'rgba(30,22,50,.3)'); c.fillStyle = g; c.fillRect(-3, -3, 6, 6); c.restore();
    if (strand) { c.strokeStyle = strand; c.lineWidth = .03; c.lineCap = 'round'; parts.forEach(([x, y, rx, ry], j) => { for (let i = 0; i < 4; i++) { const sx = x + (hash(j * 9 + i) - .5) * rx * 1.2, sy = y + (hash(j * 5 + i * 3) - .5) * ry * 1.1; c.beginPath(); c.moveTo(sx, sy + .08); c.quadraticCurveTo(sx + .05, sy, sx, sy - .09); c.stroke(); } }); }
  });
}
export const sideFar = (Hd, sg) => Hd.back > .5 || sg * Hd.fx > .45;

// ═══ new shared helpers ══════════════════════════════════════════════════════════════════════════════════════════
// face point (x, y in face units, as in def.face) → canvas point; follows the frontal face drawing as it slides with the head turn
export const faceP = (Hd, x, y) => { const d = Hd.def, R = Hd.R * (d.faceS || 1), kx = lerp(1, .9, Math.abs(Hd.fx)), tx = Hd.cx + Hd.fx * Hd.R * .2, ty = Hd.cy + Hd.fy * Hd.R * .12 + Hd.uy[1] * Hd.R * (d.faceY || 0);
  return [tx + (Hd.ux[0] * kx * x + Hd.uy[0] * y) * R, ty + (Hd.ux[1] * kx * x + Hd.uy[1] * y) * R]; };
// star: dir = 1 points up in y-up frames (body, face, head), -1 in y-down frames (hat badges)
export const star = (c, r, dir = 1, k = .42, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = dir * HP + i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
// hat factory: the deco gets the hat frame F of this hat and the options o
export const mkHat = (base, fn, o = {}) => { const h = { k: .17, tilt: 0, ...base }; if (fn) h.deco = (c, A) => fn(c, A, hatFrame(A, h, c), h, o); return h; };
export const badgeAt = (c, F, y, dx, fn) => { if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; const [x, yy] = hatFront(F, y, dx); c.translate(x, yy); c.rotate(F.ang); c.scale(F.kx, 1); fn(c, F.R); c.restore(); };
export const disc = (c, r, fill, lw, stroke = OUT) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } };
// small crown (hat badge, y down): band, three points with balls, three jewels
export function crownBadge(c, s, col = GOLD, dk = GOLDD) {
  c.beginPath(); c.moveTo(-s * .9, s * .4); c.lineTo(-s * 1.0, -s * .35); c.lineTo(-s * .5, s * .02); c.lineTo(0, -s * .55); c.lineTo(s * .5, s * .02); c.lineTo(s * 1.0, -s * .35); c.lineTo(s * .9, s * .4); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = s * .16; c.strokeStyle = OUT; c.stroke();
  for (const [x, y] of [[-s, -s * .42], [0, -s * .64], [s, -s * .42]]) { c.beginPath(); c.arc(x, y, s * .15, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = s * .1; c.stroke(); }
  c.fillStyle = dk; c.fillRect(-s * .85, s * .2, s * 1.7, s * .08); for (const [x, cl] of [[-s * .5, '#b8303a'], [0, '#2f5fa8'], [s * .5, '#b8303a']]) { c.beginPath(); c.arc(x, s * .3, s * .09, 0, TAU); c.fillStyle = cl; c.fill(); }
}
// ── costume pieces (B = body painter of the rig) ──
export function belt(B, v0, v1, col, buckle = BRASS, inner = null, line = 'rgba(14,6,4,.8)', w = 1.15) {
  B.band(v0, v1, col); B.hline(v0, .006, line); B.hline(v1, .006, line);
  if (buckle) B.spot(0, (v0 + v1) / 2, c => { const h = (v1 - v0) * 1.3, ww = h * w; c.fillStyle = buckle; c.fillRect(-ww / 2, -h / 2, ww, h); c.lineWidth = .006; c.strokeStyle = OUT; c.strokeRect(-ww / 2, -h / 2, ww, h);
    c.fillStyle = inner || col; c.fillRect(-ww * .3, -h * .28, ww * .6, h * .56); c.fillStyle = 'rgba(255,255,230,.5)'; c.fillRect(-ww * .42, h * .24, ww * .35, h * .1); });
}
// cross belts start at the shoulders (v .93: higher, the rig's body profile pinches to the neck and the belts would meet in a point)
export function crossBelts(B, col, sides = [-1, 1], W = .1, v1 = .32, line = 'rgba(40,40,60,.7)', v0 = .93) {
  for (const sg of sides) { const p0 = -.8 * sg, p1 = .55 * sg;
    B.poly([[p0 - W, v0], [p0 + W, v0], [p1 + W, v1], [p1 - W, v1]], col, line, .006);
    B.poly([[Math.PI + p0 - W, v0], [Math.PI + p0 + W, v0], [Math.PI + p1 + W, v1], [Math.PI + p1 - W, v1]], col, line, .006); }
}
// one strap over the wearer's left (side 1) or right (side -1) shoulder down to the other hip, front and back
export function strap(B, col, side = 1, W = .085, v1 = .36, line = 'rgba(20,14,10,.75)', v0 = .93) {
  const p0 = .8 * side, p1 = -.6 * side, q0 = Math.PI - .8 * side, q1 = Math.PI + .6 * side;
  B.poly([[p0 - W, v0], [p0 + W, v0], [p1 + W, v1], [p1 - W, v1]], col, line, .006); B.poly([[q0 - W, v0], [q0 + W, v0], [q1 + W, v1], [q1 - W, v1]], col, line, .006);
}
export function openCollar(B, lapel, shirt = '#fbfaf6', tie = '#15151b', v = .64, w = .24) {
  B.poly([[0, v], [w, 1], [-w, 1]], shirt, 'rgba(60,50,40,.45)', .006);
  if (tie) B.poly([[-.04, .97], [.04, .97], [.05, v + .12], [0, v + .06], [-.05, v + .12]], tie, OUT, .005);
  if (lapel) for (const sg of [-1, 1]) B.poly([[sg * .06, v - .02], [sg * .36, v + .16], [sg * .62, 1], [sg * .3, 1]], lapel, OUT, .007);
}
export function dblBreast(B, vs, sp, col, dk, r = .02, edge = 'rgba(0,0,0,.4)') { B.poly([[-.12, .12], [.32, .12], [.32, Math.max(...vs) + .12], [-.12, Math.max(...vs) + .12]], null, edge, .008); for (const v of vs) for (const s of [-1, 1]) button(B, s * sp, v, r, col, dk); }
export function flapPocket(B, ph, v, w, h, col, line, btn) { B.poly([[ph - w, v - h], [ph + w, v - h], [ph + w, v], [ph - w, v]], null, line, .006); B.poly([[ph - w - .02, v - .025], [ph + w + .02, v - .025], [ph + w + .02, v + .03], [ph - w - .02, v + .03]], col, OUT, .005); if (btn) button(B, ph, v - .008, .012, btn[0], btn[1]); }
export function standCollar(B, col, tabs, v0 = .9) { B.band(v0, 1, col); B.hline(v0, .01, 'rgba(0,0,0,.35)'); if (tabs) for (const sg of [-1, 1]) B.poly([[sg * .07, .995], [sg * .32, .995], [sg * .3, v0 + .015], [sg * .09, v0 + .015]], tabs, OUT, .004); }
export const boards = (B, col, edge, btn) => { for (const sg of [-1, 1]) B.spot(sg * 1.35, .92, c => { c.fillStyle = col; c.fillRect(-.065, -.025, .13, .046); c.lineWidth = .006; c.strokeStyle = edge || OUT; c.strokeRect(-.065, -.025, .13, .046); if (btn) { c.beginPath(); c.arc(.04, 0, .012, 0, TAU); c.fillStyle = btn; c.fill(); } }); };
export const epaulettes = (B, col, dk, fringe = 7, len = .05) => { for (const sg of [-1, 1]) B.spot(sg * 1.32, .93, c => { c.fillStyle = col; c.fillRect(-.075, -.03, .15, .055); c.lineWidth = .006; c.strokeStyle = dk; c.strokeRect(-.075, -.03, .15, .055);
  for (let i = 0; i < fringe; i++) { c.beginPath(); c.moveTo(-.065 + i * .13 / (fringe - 1), -.03); c.lineTo(-.065 + i * .13 / (fringe - 1), -.03 - len); c.lineWidth = .01; c.strokeStyle = col; c.stroke(); } }); };
// lines in (phi, v) drawn in short pieces, so each piece is clipped to the visible side on its own
export function seg(B, p0, v0, p1, v1, lw, col, n = 6) { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; B.curve([[lerp(p0, p1, a), lerp(v0, v1, a)], [lerp(p0, p1, b), lerp(v0, v1, b)]], lw, col); } }
export function quilt(B, v0, v1, step, lw, col, slope = 1.4) { for (let k = -14; k <= 14; k++) for (const s of [-1, 1]) seg(B, k * step - s * slope * .5, v0, k * step + s * slope * .5, v1, lw, col, 8); }
export function zig(B, v, amp, step, lw, col) { for (let p = -Math.PI; p < Math.PI; p += step) B.curve([[p, v - amp], [p + step / 2, v + amp], [p + step, v - amp]], lw, col); }
export const dots = (B, list, r, col) => { for (const [ph, v] of list) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); }); };

// ── hair, faces ──
// side hair + hair over the crown under a hat (edge of a cap) + back of the head
export const sideHair = (col, colL, o = {}) => Hd => { const { y0 = -.3, y1 = .6, k = .17, nY = -.3 } = o; Hd.side(-1, y0, y1, k, col); Hd.side(1, y0, y1, k, col); nape(Hd, col, nY, { colL }); };
// slicked hair with a side parting (no hat): band over the crown with a swoop, parting on the character's right
export function slick(Hd, col, colL, colD) {
  Hd.side(-1, -.3, .6, .19, col); Hd.side(1, -.3, .6, .19, col);
  Hd.frame(c => { c.beginPath(); c.moveTo(-1.3, .2); c.quadraticCurveTo(-.75, .34, -.36, .5); c.quadraticCurveTo(.2, .28, .95, .4); c.lineTo(1.3, .25); c.lineTo(1.3, 1.4); c.lineTo(-1.3, 1.4); c.closePath(); c.fillStyle = col; c.fill();
    c.strokeStyle = colD; c.lineWidth = .035; c.lineCap = 'round'; c.beginPath(); c.moveTo(-.36, .5); c.quadraticCurveTo(-.42, .78, -.3, 1.05); c.stroke();
    c.strokeStyle = colL; c.lineWidth = .045; for (const [x0, y0, x1, y1] of [[-.2, .48, .6, .62], [-.15, .66, .55, .86], [-.62, .42, -.55, .8], [-.1, .82, .4, 1.0]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, y1 + .04, x1, y1); c.stroke(); } });
  nape(Hd, col, -.3, { colL });
}
// messy hair poking out under a hat: tufts beyond the head outline at the ears (drawn in hairTop)
export function tufts(Hd, col, colL, y = .25) { for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; Hd.frame(c => { const x0 = sg * .9 + Hd.fx * .2, pts = [[x0, y + .25], [x0 + sg * .3, y + .18], [x0 + sg * .12, y + .08], [x0 + sg * .34, y - .02], [x0 + sg * .1, y - .1], [x0 + sg * .26, y - .22], [x0 - sg * .02, y - .25]];
  poly(c, pts); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill(); c.strokeStyle = colL; c.lineWidth = .03; c.beginPath(); c.moveTo(x0 + sg * .05, y + .15); c.lineTo(x0 + sg * .2, y + .05); c.stroke(); }); } }
// bald crown shine (head units)
export const shine = Hd => Hd.frame(c => { c.beginPath(); c.ellipse(-.3 + .3 * Hd.fx, .68, .2, .07, .45, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.beginPath(); c.arc(-.02 + .3 * Hd.fx, .78, .035, 0, TAU); c.fill(); });
// white / grey tufts at the ears of a bald head (far one behind the head, as for the pack MAYOR)
export const earTuft = (col, colD, k = 1) => (Hd, sg) => { const s = clamp(1 - sg * Hd.fx * .55, .45, 1.25); fuzz(Hd, [[sg * .88 + Hd.fx * .22, -.06, .14 * s * k, .3 * k, sg * .12, 9, .22, 3 + sg]], col, colD); };
// moustaches (face units, above the mouth; they never cover it). s = E.smile lifts the tips.
export const TACHE = {
  walrus: (c, E, col, colD) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.3); c.bezierCurveTo(sg * .16, -.24, sg * .34, -.3, sg * .36, -.52 + s); c.bezierCurveTo(sg * .28, -.47, sg * .14, -.46, 0, -.42); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.moveTo(sg * .08, -.34); c.quadraticCurveTo(sg * .2, -.33, sg * .28, -.45); c.lineWidth = .025; c.strokeStyle = colD; c.stroke(); } },
  droop: (c, E, col, colD) => { const s = E.smile * .02; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.3); c.bezierCurveTo(sg * .16, -.25, sg * .3, -.3, sg * .33, -.5); c.quadraticCurveTo(sg * .36, -.66 + s, sg * .3, -.76 + s); c.quadraticCurveTo(sg * .24, -.6, sg * .22, -.46); c.quadraticCurveTo(sg * .12, -.42, 0, -.4); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = .032; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(sg * .1, -.34); c.quadraticCurveTo(sg * .24, -.38, sg * .29, -.6); c.lineWidth = .022; c.strokeStyle = colD; c.stroke(); } },
  handle: (c, E, col, colD) => { const s = E.smile * .03; c.save(); c.translate(0, -.16); c.scale(.82, .82);
    for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.2); c.bezierCurveTo(sg * .12, -.14, sg * .3, -.2, sg * .4, -.16 + s); c.bezierCurveTo(sg * .47, -.12 + s, sg * .47, -.04 + s, sg * .4, -.02 + s);
      c.bezierCurveTo(sg * .43, -.1 + s, sg * .36, -.3, sg * .16, -.33); c.bezierCurveTo(sg * .08, -.34, sg * .02, -.3, 0, -.27); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }
    c.beginPath(); c.moveTo(-.2, -.22); c.quadraticCurveTo(-.1, -.19, -.03, -.24); c.lineWidth = .025; c.strokeStyle = colD; c.stroke(); c.restore(); },
  curl: (c, E, col, colD) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.31); c.bezierCurveTo(sg * .14, -.25, sg * .3, -.34, sg * .38, -.36 + s); c.bezierCurveTo(sg * .48, -.36 + s, sg * .52, -.24 + s, sg * .44, -.2 + s); c.bezierCurveTo(sg * .4, -.24 + s, sg * .42, -.3 + s, sg * .38, -.42 + s);
    c.bezierCurveTo(sg * .26, -.46, sg * .12, -.44, 0, -.39); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .032; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(sg * .1, -.35); c.quadraticCurveTo(sg * .22, -.36, sg * .32, -.4); c.lineWidth = .02; c.strokeStyle = colD; c.stroke(); } },
  full: (c, E, col) => { const s = E.smile * .02; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.29); c.quadraticCurveTo(sg * .2, -.23, sg * .4, -.42 + s); c.quadraticCurveTo(sg * .2, -.39, 0, -.37); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .03; c.strokeStyle = OUT; c.stroke(); } },
  thin: (c, E, col) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * .02, -.34); c.bezierCurveTo(sg * .1, -.39, sg * .2, -.37, sg * .24, -.28 + s); c.lineWidth = .035; c.strokeStyle = col === OUT ? OUT : col; c.lineCap = 'round'; c.stroke(); } },
};
export const tache = (kind, col, colD = 'rgba(0,0,0,.35)', frost, k = 1) => (c, E) => { if (k !== 1) { c.save(); c.translate(0, -.32); c.scale(k, k); c.translate(0, .32); } TACHE[kind](c, E, col, colD); if (k !== 1) c.restore(); if (frost) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = .022; c.lineCap = 'round'; for (const [x, y] of [[-.28, -.36], [-.14, -.33], [.12, -.34], [.26, -.37], [0, -.32]]) { c.beginPath(); c.moveTo(x - .03, y); c.lineTo(x + .03, y - .04); c.stroke(); } } };
// beards (fuzz on the head, drawn in hairTop so they sit over the chin; never over the mouth)
export const BEARD = {
  full: fx => [[fx, -1.1, .58, .27, 0, 12, .18, 3], [fx - .72 * (1 - .3 * Math.max(0, fx * 5)), -.62, .2, .38, .25, 8, .2, 5], [fx + .72 * (1 - .3 * Math.max(0, -fx * 5)), -.62, .2, .38, -.25, 8, .2, 7]],
  short: fx => [[fx, -1.04, .5, .2, 0, 11, .16, 3], [fx - .76, -.56, .16, .34, .25, 7, .18, 5], [fx + .76, -.56, .16, .34, -.25, 7, .18, 7]],
  long: fx => [[fx, -1.12, .56, .3, 0, 12, .16, 3], [fx * 1.1, -1.55, .5, .48, 0, 11, .16, 11], [fx * 1.2, -2.0, .36, .38, 0, 9, .2, 13], [fx - .72, -.56, .2, .4, .25, 8, .2, 5], [fx + .72, -.56, .2, .4, -.25, 8, .2, 7]],
  belt: fx => [[fx, -1.12, .56, .3, 0, 12, .16, 3], [fx * 1.1, -1.6, .54, .55, 0, 11, .16, 11], [fx * 1.25, -2.25, .44, .5, 0, 10, .18, 13], [fx * 1.35, -2.75, .3, .32, 0, 8, .22, 17], [fx - .72, -.56, .2, .4, .25, 8, .2, 5], [fx + .72, -.56, .2, .4, -.25, 8, .2, 7]],
};
export const beard = (kind, col, strand) => Hd => { if (Hd.back > .5) return; fuzz(Hd, BEARD[kind](Hd.fx * .2), col, strand); };
export const cheeks = (c, a = .35) => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .52, -.34, .13, .08, 0, 0, TAU); c.fillStyle = `rgba(236,118,128,${a})`; c.fill(); } };
export const freckles = c => { c.fillStyle = 'rgba(200,110,60,.55)'; for (const [x, y] of [[-.5, -.26], [-.44, -.34], [-.56, -.36], [.5, -.26], [.44, -.34], [.56, -.36]]) { c.beginPath(); c.arc(x, y, .025, 0, TAU); c.fill(); } };
export const smear = (c, x, y, col, k = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, .2 * k); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.beginPath(); c.ellipse(x, y, .2 * k, .12 * k, -.4, 0, TAU); c.fillStyle = g; c.fill(); };
export const bags = (c, d, a = .5) => { const ex = d.eyeX ?? .29, ey = d.eyeY ?? -.1; for (const sg of [-1, 1]) { c.beginPath(); c.arc(sg * ex, ey - .03, .16, -2.4, -.75); c.lineWidth = .03; c.strokeStyle = `rgba(110,96,140,${a})`; c.stroke(); } };
export const wrinkles = (c, n = 2) => { c.lineWidth = .025; c.strokeStyle = 'rgba(110,96,140,.5)'; c.lineCap = 'round'; for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(-.3, .5 + i * .09); c.quadraticCurveTo(0, .54 + i * .09, .3, .5 + i * .09); c.stroke(); } };
export const stubble = c => { c.fillStyle = 'rgba(60,50,60,.35)'; for (let i = 0; i < 26; i++) { const a = -2.6 + hash(i * 3.3) * 2.1, r = .62 + hash(i * 7.1) * .26; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * .9 - .05, .016, 0, TAU); c.fill(); } };
export const G_SLIM = { TL: .58, BW: .19, th: .36, sh: .36, ua: .31, fa: .3, shW: .13, shDrop: .14, hipW: .075, foot: .085, handL: .13, handW: .088, cuffL: .055 };
export const G_TALL = { TL: .62, BW: .17, th: .39, sh: .39, ua: .32, fa: .31, shW: .12, shDrop: .13, hipW: .07, foot: .088, handL: .13, handW: .086, cuffL: .05 };
export const G_MID = { TL: .58, BW: .2, th: .35, sh: .35, ua: .3, fa: .29, shW: .14, shDrop: .15, hipW: .08, foot: .09, handL: .13, handW: .09, cuffL: .05 };
export const G_STOUT = { R: .26, TL: .64, BW: .2, th: .29, sh: .29, ua: .3, fa: .29, shW: .18, shDrop: .19, hipW: .1, foot: .088, ankle: .065, handL: .135, handW: .1, cuffL: .07, bootK: 1.1 };
export const G_BARREL = { TL: .62, BW: .21, th: .3, sh: .3, ua: .3, fa: .29, shW: .17, shDrop: .17, hipW: .09, foot: .088, handL: .135, handW: .1, cuffL: .07, bootK: 1.08 };
export const G_SHORTWIDE = { TL: .54, BW: .21, th: .29, sh: .29, ua: .28, fa: .27, shW: .19, shDrop: .17, hipW: .1, foot: .085, handL: .13, handW: .095, cuffL: .05, bootK: 1.05 };
export const G_SMALL = { TL: .54, BW: .19, th: .29, sh: .29, ua: .29, fa: .28, shW: .13, shDrop: .14, hipW: .075, foot: .082, handL: .125, handW: .09, cuffL: .05 };
export const BOOT_BLK = { col: '#18171d', sole: '#0b0a0e', lace: null }, BOOT_BRN = { col: '#4b3527', sole: '#1e140e', lace: '#d9c09a' }, SHOE_BLK = { col: '#26242b', sole: '#0c0b0e', lace: null };
export const G_KID = { R: .26, TL: .42, BW: .17, th: .25, sh: .25, ua: .24, fa: .23, shW: .12, shDrop: .12, hipW: .065, foot: .075, handL: .115, handW: .08, cuffL: .04 };
export const SNEAK = { col: '#fbfbf8', sole: '#c3c9d2', lace: '#d9483a' };
// hair shape on the head, drawn in hairTop: outlined only outside the head circle, so the hairline on the face stays clean; hl = highlight strokes [x0, y0, x1, y1]
export function blob(Hd, path, col, hl, colL) {
  Hd.frame(c => {
    c.save(); c.beginPath(); c.rect(-5, -5, 10, 10); c.arc(0, 0, 1, 0, TAU, true); c.clip('evenodd'); path(c); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.restore();
    path(c); c.fillStyle = col; c.fill();
    if (hl) { c.save(); path(c); c.clip(); c.strokeStyle = colL || 'rgba(255,255,255,.4)'; c.lineWidth = .04; c.lineCap = 'round'; c.globalAlpha = .7;
      for (const [x0, y0, x1, y1] of hl) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + .05, Math.max(y0, y1) + .05, x1, y1); c.stroke(); } c.restore(); }
  });
}
export const circ = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
// hair tops (head units, y toward the crown); every path starts its own beginPath
export const TOPS = {
  swept: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.28, .75, -.7, 1.32, .1, 1.32); c.bezierCurveTo(.85, 1.32, 1.28, .8, 1.05, .02); c.lineTo(.9, .4); c.quadraticCurveTo(.5, .72, 0, .66); c.quadraticCurveTo(-.55, .6, -.9, .3); c.closePath(); },
  short: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.14, 0, 1.14); c.bezierCurveTo(.6, 1.14, 1.18, .7, 1.05, .02); c.lineTo(.9, .36); c.lineTo(.7, .5); c.lineTo(.45, .62); c.lineTo(.2, .56); c.lineTo(-.1, .66); c.lineTo(-.4, .58); c.lineTo(-.7, .5); c.lineTo(-.9, .3); c.closePath(); },
  parted: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.2, .7, -.6, 1.18, 0, 1.18); c.bezierCurveTo(.6, 1.18, 1.2, .7, 1.05, .02); c.lineTo(.92, .35); c.quadraticCurveTo(.7, .6, .2, .7); c.quadraticCurveTo(-.2, .64, -.5, .5); c.quadraticCurveTo(-.8, .46, -.9, .25); c.closePath(); },
  pixie: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.16, 0, 1.16); c.bezierCurveTo(.6, 1.16, 1.18, .7, 1.05, .02); c.lineTo(.92, .4); c.quadraticCurveTo(.5, .52, .1, .72); c.quadraticCurveTo(-.3, .5, -.6, .6); c.lineTo(-.9, .3); c.closePath(); },
  buzz: c => { c.beginPath(); c.moveTo(-1.02, .05); c.bezierCurveTo(-1.08, .65, -.55, 1.04, 0, 1.04); c.bezierCurveTo(.55, 1.04, 1.08, .65, 1.02, .05); c.lineTo(.88, .45); c.quadraticCurveTo(0, .78, -.88, .45); c.closePath(); },
  curly: c => { c.beginPath(); for (let i = 0; i <= 10; i++) { const a = .05 + (Math.PI - .1) * i / 10; circ(c, Math.cos(a) * 1.02, Math.sin(a) * 1.02, .3 + (i % 2) * .05); } c.moveTo(-1, 0); c.lineTo(-.9, .5); c.lineTo(.9, .5); c.lineTo(1, 0); c.lineTo(1, 1); c.lineTo(-1, 1); c.closePath(); },
  bob: c => { c.beginPath(); c.moveTo(-1.08, -.7); c.bezierCurveTo(-1.35, .6, -.8, 1.3, 0, 1.3); c.bezierCurveTo(.8, 1.3, 1.35, .6, 1.08, -.7); c.lineTo(.96, -.1); c.lineTo(.92, .3); c.quadraticCurveTo(.5, .62, 0, .56); c.quadraticCurveTo(-.5, .62, -.92, .3); c.lineTo(-.96, -.1); c.closePath(); },
  longhair: c => { c.beginPath(); c.moveTo(-1.08, -1.2); c.bezierCurveTo(-1.4, .5, -.85, 1.3, 0, 1.3); c.bezierCurveTo(.85, 1.3, 1.4, .5, 1.08, -1.2); c.lineTo(.96, -.2); c.lineTo(.92, .3); c.quadraticCurveTo(.4, .66, -.1, .6); c.quadraticCurveTo(-.6, .58, -.92, .3); c.lineTo(-.96, -.2); c.closePath(); },
  bun: c => { c.beginPath(); circ(c, 0, 1.3, .3); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.12, 0, 1.12); c.bezierCurveTo(.6, 1.12, 1.18, .7, 1.05, .02); c.lineTo(.92, .36); c.quadraticCurveTo(.5, .62, 0, .6); c.quadraticCurveTo(-.5, .62, -.92, .36); c.closePath(); },
  wild: c => { c.beginPath(); const n = 13; for (let i = 0; i <= n; i++) { const a = Math.PI * 1.06 - Math.PI * 1.12 * i / n, r = i % 2 ? 1.0 : 1.34 + .1 * Math.sin(i * 2.3); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.02); }
    c.lineTo(.9, .42); c.lineTo(.5, .52); c.lineTo(.2, .44); c.lineTo(-.1, .56); c.lineTo(-.4, .46); c.lineTo(-.7, .52); c.lineTo(-.9, .4); c.closePath(); },
};
// hair set for a head without headwear: side hair + top (hairTop) + back of the head for long styles
export function hairDo(style, col, colL, o = {}) {
  const top = TOPS[style], hl = o.hl || [[-.5, 1.0, .3, 1.05], [-.2, .85, .5, .9]];
  const long = style === 'bob' || style === 'longhair';
  return {
    hairCol: col,
    hair(Hd) { if (!long) { Hd.side(-1, -.3, .55, .2, col); Hd.side(1, -.3, .55, .2, col); } nape(Hd, col, long ? -.7 : -.3, { colL }); },
    hairTop(Hd) { if (top) blob(Hd, top, col, style === 'buzz' ? null : hl, colL); if (o.extra) o.extra(Hd); },
  };
}
// spectacles in face units: round or rectangular rims, bridge and temples
export function spectacles(c, d, o = {}) {
  const { kind = 'round', col = '#2c2e36', lw = .045, r = .23, tint = 'rgba(200,225,245,.16)' } = o, ex = d.eyeX ?? .29, ey = (d.eyeY ?? -.1) + .03;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const sg of [-1, 1]) {
    c.beginPath(); if (kind === 'rect') c.roundRect(sg * ex - r * 1.05, ey - r * .78, r * 2.1, r * 1.56, .06); else c.arc(sg * ex, ey, r, 0, TAU);
    c.fillStyle = tint; c.fill(); c.lineWidth = lw; c.strokeStyle = col; c.stroke();
    c.beginPath(); c.arc(sg * ex, ey, r * .72, 2.3, 2.9); c.lineWidth = .03; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke();
    c.beginPath(); c.moveTo(sg * (ex + r), ey + .03); c.lineTo(sg * .98, ey + .08); c.lineWidth = .035; c.strokeStyle = col; c.stroke();
  }
  c.beginPath(); c.moveTo(-(ex - r), ey + .02); c.quadraticCurveTo(0, ey + .1, ex - r, ey + .02); c.lineWidth = .035; c.strokeStyle = col; c.stroke(); c.restore();
}
// rib knit ticks: columns of thin vertical lines
export const ribs = (B, p0, p1, v0, v1, step, lw, col) => { for (let p = p0; p <= p1; p += step) B.vline(p, v0, v1, lw, col); };
// patch pocket with a flap and a button (breast and hip pockets of vests, coats, overalls)
export const patchPocket = (B, ph, v, w, h, col, line, btn) => { B.poly([[ph - w, v - h], [ph + w, v - h], [ph + w, v], [ph - w, v]], col, line, .006); B.poly([[ph - w - .01, v - .028], [ph + w + .01, v - .028], [ph + w + .01, v + .026], [ph - w - .01, v + .026]], col, OUT, .005); if (btn) button(B, ph, v - .01, .012, btn[0], btn[1]); };
// trousers / skirt band at the hem with a centre crease
export const trousers = (B, v, col, crease = 'rgba(0,0,0,.35)') => { B.band(0, v, col); B.vline(0, 0, v, .008, crease); };
// pearl necklace / pearl buttons
export const pearls = (B, list, r = .014) => { for (const [ph, v] of list) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#fbf8f2'; c.fill(); c.lineWidth = .004; c.strokeStyle = 'rgba(120,100,130,.7)'; c.stroke(); }); };
// tuft of spikes over the crown (messy hair): arc over the head with a jagged fringe; wild 0..1 makes the spikes longer
export const spiky = (Hd, o) => Hd.frame(c => { const { a0 = .2, a1 = Math.PI - .2, r = 1.1, y = .5, n = 5, amp = .17, col, colL, wild = 1 } = o, [lx] = lightH(Hd), pts = [];
  for (let i = 0; i <= 26; i++) { const a = a0 + (a1 - a0) * i / 26, rr = r + wild * (i % 2 ? .07 : -.015); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const x1 = Math.cos(a1) * .98, x0 = Math.cos(a0) * .98, ye = Math.sin(a0) * .98; for (let i = 0; i <= n * 2; i++) { const q = i / (n * 2), k = Math.pow(Math.sin(q * Math.PI), .6); pts.push([x1 + (x0 - x1) * q, ye + (y - ye) * k + (i % 2 ? -amp : amp * .4) * k]); }
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
  if (colL) { c.strokeStyle = colL; c.lineWidth = .05; c.globalAlpha = .7; for (const q of [.3, .5, .7]) { const x = (x1 + (x0 - x1) * q) + lx * .12; c.beginPath(); c.moveTo(x, y + .22); c.quadraticCurveTo(x + .05, .85, x + .02, .98); c.stroke(); } c.globalAlpha = 1; } });
// ── headwear decos for the civil cast ──
export function capD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip();
  for (const s of [-1.1, 0, 1.1]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; poly(c, Array.from({ length: 11 }, (_, i) => F.S(.4 + .6 * i / 10, a))); c.lineWidth = R * .03; c.strokeStyle = o.seam || 'rgba(0,0,0,.3)'; if (o.stitch) c.setLineDash([R * .05, R * .04]); c.stroke(); c.setLineDash([]); }
  if (o.weave) for (let j = 0; j < 36; j++) { const a = wrap(j / 36 * TAU + F.al), ca = Math.cos(a); if (ca < .05) continue; for (let i = 0; i < 5; i++) { const p = F.S(.1 + i * .17, a + (i % 2) * .06); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + R * .05, p[1] - R * .03); c.lineWidth = R * .02; c.strokeStyle = o.weave; c.stroke(); } }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .34); c.fill(); c.restore();
  const [bx, by] = F.P(0, e1 + oo.r1 * (oo.dome || 0)); c.beginPath(); c.ellipse(bx, by, R * .09, R * .045, F.ang, 0, TAU); c.fillStyle = h.colD; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; visor(c, F, o.visor || h.colD, .64, .16, o.trim); c.restore();
  if (o.patch) badgeAt(c, F, oo.e0 + .22, 0, (cc, RR) => { cc.beginPath(); cc.roundRect(-RR * .17, -RR * .11, RR * .34, RR * .22, RR * .05); cc.fillStyle = o.patch; cc.fill(); cc.lineWidth = RR * .025; cc.strokeStyle = o.patchLine || OUT; cc.stroke();
    cc.beginPath(); cc.moveTo(-RR * .1, RR * .01); cc.quadraticCurveTo(0, -RR * .09, RR * .1, RR * .01); cc.lineWidth = RR * .03; cc.strokeStyle = h.col; cc.stroke(); });
}

// from the pack's cast/costumes_military.js (peaked cap, plain cockade) and costumes_civil.js (braid), unchanged
export function peakD(c, A, F, h, o) {
  const { R } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.1, o.shadeA ?? .25); c.fill();
  F.arc(F.e1 - .04, .98); c.lineWidth = R * .02; c.strokeStyle = 'rgba(0,0,0,.18)'; c.stroke(); c.restore();
  if (o.cord) { F.arc(oo.e0 + oo.bandH * .55, 1.02); c.lineWidth = R * .05; c.strokeStyle = o.cord; c.stroke(); }
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; visor(c, F, o.visor || '#15151b', o.bw ?? .66, o.dd ?? .17, o.trim); c.restore();
  if (o.badge) badgeAt(c, F, oo.e0 + (o.by ?? .22), 0, o.badge);
}
export const cockade = (rim, mid, dot) => (c, R) => { disc(c, R * .14, rim, R * .045); disc(c, R * .09, mid); if (dot) disc(c, R * .035, dot); };
export const peakHat = (o, deco) => mkHat({ e0: .6, h: .36, r0: .92, r1: 1.14, bandH: .17, tilt: .08, k: .24, ...o }, peakD, deco);
export const braid = (col, colL, tie) => Hd => { if (Hd.back > .7) return; const sg = Hd.fx > .4 ? 1 : -1, x = sg * (1.02 - .1 * Math.abs(Hd.fx)), P = [[x, .15, .22], [x + sg * .08, -.3, .24], [x + sg * .1, -.8, .24], [x + sg * .05, -1.3, .22], [x, -1.75, .2]];
  Hd.frame(c => { const path = () => { c.beginPath(); for (const [px, py, r] of P) circ(c, px, py, r); };
    path(); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); path(); c.fillStyle = col; c.fill();
    c.strokeStyle = colL; c.lineWidth = .03; c.lineCap = 'round'; c.globalAlpha = .6; for (let i = 0; i < P.length - 1; i++) { c.beginPath(); c.moveTo(P[i][0] - .1, P[i][1]); c.quadraticCurveTo(P[i][0] + .1, (P[i][1] + P[i + 1][1]) / 2, P[i + 1][0] - .1, P[i + 1][1]); c.stroke(); } c.globalAlpha = 1;
    c.beginPath(); c.ellipse(x - sg * .02, .42, .15, .2, sg * .5, 0, TAU); c.fillStyle = tie; c.fill(); c.lineWidth = LWH(Hd) * .8; c.stroke(); }); };

// ═══ part 2: ours, the Indian cast ════════════════════════════════════════════════════════════════════════════════
// Skin tones. The rig reads def.skin (its default is the pack's warm white); its head shade is a fixed lavender made for white, so skinWash paints the same shade in
// the tone's own colour. Ink features (#1d1722) stay readable on every tone here: the darkest keeps a contrast of 3.5 : 1 and more (sz/ours/tools/cast_lint.mjs).
export const TONE = {
  wheat: { skin: '#ecc79f', shade: '164,96,78', hand: '#e2b78c', blush: 'rgba(214,84,74,.26)' },
  almond: { skin: '#dcae80', shade: '142,78,58', hand: '#cf9d6e', blush: 'rgba(196,72,56,.24)' },
  brown: { skin: '#c99064', shade: '112,56,42', hand: '#b97f54', blush: 'rgba(168,56,40,.24)' },
  deep: { skin: '#b0784e', shade: '84,40,32', hand: '#a06a42', blush: 'rgba(140,44,30,.26)' },
};
// the head's shade in the skin's own colour: same light, same geometry as the rig's drawHead (call first in def.hair, inside the head circle)
export function skinWash(Hd, tone) {
  const { c, R, cx, cy, l2, uy, roll, def } = Hd, [lx, ly] = l2;
  c.fillStyle = tone.skin; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  const gx = cx + lx * R * .3, gy = cy + ly * R * .3, g = c.createRadialGradient(gx, gy, R * .76, gx, gy, R * 1.36);
  g.addColorStop(0, `rgba(${tone.shade},0)`); g.addColorStop(.55, `rgba(${tone.shade},.2)`); g.addColorStop(1, `rgba(${tone.shade},.62)`); c.fillStyle = g; c.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  if (def.hat || def.capShade) { const e0 = def.hat ? def.hat.e0 : def.capShade; c.save(); c.translate(cx + uy[0] * R * (e0 - .02) - lx * R * .05, cy + uy[1] * R * (e0 - .02) - ly * R * .1); c.rotate(roll); c.scale(1, .5);
    const gs = c.createRadialGradient(0, 0, R * .25, 0, 0, R * 1.2); gs.addColorStop(0, `rgba(${tone.shade},.5)`); gs.addColorStop(.6, `rgba(${tone.shade},.3)`); gs.addColorStop(1, `rgba(${tone.shade},0)`); c.fillStyle = gs; c.beginPath(); c.arc(0, 0, R * 1.2, 0, TAU); c.fill(); c.restore(); }
}
// a def in a skin tone: head, bare five-finger hands (the rig's glove in skin colour; the cuff = the sleeve end or the bangles). Wraps def.hair so the wash comes first.
// The rig's own side hair (Hd.side) is cut off square below, and from the side it grows to the eye: with dark hair on brown skin that reads as a black card on the cheek.
// Ours ends in a sideburn: the same sickle, narrower when the head turns, its lower edge curved back to the nape. def.temple = another colour there (greying hair).
const softSide = (Hd, temple) => (sg, y0, y1, k, col) => Hd.frame(c => { const ke = clamp(k - sg * Hd.fx * .4, .03, .52), X = y => sg * (Math.sqrt(Math.max(0, 1 - y * y)) - ke), yk = y0 + .34, n = 12;
  c.beginPath(); c.moveTo(sg * 1.4, y1); for (let i = 0; i <= n; i++) { const y = lerp(y1, yk, i / n); c.lineTo(X(y), y); }
  c.bezierCurveTo(X(yk - .12), yk - .12, X(yk - .2) + sg * .02, y0 + .02, X(y0) + sg * ke * .5, y0 + .02); c.quadraticCurveTo(X(y0) + sg * ke * .85, y0 - .02, sg * 1.4, y0 - .34); c.closePath(); c.fillStyle = temple || col; c.fill(); });
export function inTone(def, tone, sleeve, flare = .12) {
  const hair = def.hair;
  return { ...def, tone, skin: tone.skin, hair(Hd) { skinWash(Hd, tone); if (hair) { const own = Hd.side; Hd.side = softSide(Hd, def.temple); hair(Hd); Hd.side = own; } }, hand: [tone.hand], glove: { col: tone.hand, cuff: sleeve, flare } };
}
export const blush = (c, tone, y = -.32) => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .52, y, .13, .075, 0, 0, TAU); c.fillStyle = tone.blush; c.fill(); } };
// plain slip-on shoes. The rig draws one foot shape, a closed boot: bare feet or sandals cannot be drawn on it, so no costume claims them
export const slipOns = (col, sole = '#2a1a12') => ({ col, sole, lace: null });

// woven border (zari): a gold band with a zigzag and dots between two lines
export function zari(B, v0, v1, col, line, motif = '#8a1f2c', step = .2) {
  B.band(v0, v1, col); B.hline(v0, .007, line); B.hline(v1, .007, line); const m = (v0 + v1) / 2, h = (v1 - v0) * .3;
  zig(B, m, h, step, .007, motif);
}
// small motif repeated over the cloth (block print, brocade): rows offset by half a step; fn(c, k) draws one motif at the origin
export function print(B, v0, v1, dv, dph, fn, skip) { for (let j = 0, v = v0; v <= v1; v += dv, j++) for (let p = -Math.PI + (j % 2) * dph / 2; p < Math.PI - .01; p += dph) if (!skip || !skip(wrap(p), v)) B.spot(p, v, fn); }
export const buti = (col, r = .012) => c => { c.fillStyle = col; for (let i = 0; i < 4; i++) { const a = i * HP; c.beginPath(); c.ellipse(Math.cos(a) * r * .8, Math.sin(a) * r * .8, r * .62, r * .36, a, 0, TAU); c.fill(); } };
// a check cloth (gamcha, lungi) inside the area [p0, p1] × [v0, v1]
export function checks(B, p0, p1, v0, v1, np, nv, col, lw = .009) {
  for (let i = 1; i < np; i++) B.vline(lerp(p0, p1, i / np), v0, v1, lw, col);
  for (let j = 1; j < nv; j++) B.hline(lerp(v0, v1, j / nv), lw * .8, col, p0, p1);
}
// a folded cotton towel (gamcha) over the wearer's left (side 1) or right (-1) shoulder: one end in front, one behind, checks, end stripes and a fringe
export function gamcha(B, o = {}) {
  const { side = 1, col = '#f4ecdc', check = '#c2352f', v1 = .5, vb = .44, w = .24, p = .74 } = o;
  for (const [pc, v] of [[side * p, v1], [Math.PI - side * p, vb]]) {
    B.poly([[pc - w, .99], [pc + w, .99], [pc + w * 1.04, .8], [pc + w * 1.06, v], [pc - w * 1.06, v], [pc - w * 1.04, .8]], col, OUT, .009);
    checks(B, pc - w, pc + w, v + .02, .97, 4, 9, check, .008);
    B.hline(v + .035, .016, check, pc - w * 1.04, pc + w * 1.04);
    for (let i = 0; i <= 6; i++) B.vline(lerp(pc - w, pc + w, i / 6), v - .03, v + .004, .008, OUT);
  }
}
// ── headwear: the wound turban (pagri, safa). A hat for the rig (S.hatUp / hatOff work); the deco draws the cloth over the rig's crown:
// wraps crossing over the forehead that slide with the face, plain wraps from behind. o: { w half width, top, wraps, line (thread stripe), dots (bandhani), brooch, plume }
export function turbanD(c, A, F, h, o) {
  const { R } = F, { w = 1.24, top = 1.5, wraps = 5, low = .24, mid = .5 } = o, dE = F.dE, P = (x, y) => F.P(x, y + dE), M = (x, y) => { const q = P(x, y); c.moveTo(q[0], q[1]); }, L = (x, y) => { const q = P(x, y); c.lineTo(q[0], q[1]); },
    Z = (a, b, d, e, f, g) => { const q = P(a, b), r = P(d, e), s = P(f, g); c.bezierCurveTo(q[0], q[1], r[0], r[1], s[0], s[1]); }, Qd = (a, b, d, e) => { const q = P(a, b), r = P(d, e); c.quadraticCurveTo(q[0], q[1], r[0], r[1]); };
  const shape = () => { c.beginPath(); M(-1.04, low); Z(-w * 1.12, .55, -w * 1.02, top * .82, -.66, top * .94); Z(-.28, top * 1.05, .28, top * 1.05, .66, top * .94); Z(w * 1.02, top * .82, w * 1.12, .55, 1.04, low); Qd(.62 * 1, mid, 0, mid + .03); Qd(-.62, mid, -1.04, low); c.closePath(); };
  shape(); c.lineJoin = 'round'; c.lineWidth = F.lw; c.strokeStyle = OUT; c.stroke(); shape(); c.fillStyle = h.col; c.fill();
  c.save(); shape(); c.clip();
  const cx = .42 * F.fx * F.vis, dy = (top - mid) / (wraps - .6), drop = .5;
  // one wrap on side sg: from the crossing over the forehead down to the side of the head; drawn right side first, the left side over it
  const edge = (sg, i) => { const y = mid - .06 + i * dy, x0 = cx - sg * .13, x1 = sg * 1.45; return [[x0, y + .02 * i], [lerp(x0, x1, .45), y + .05 - drop * .12], [x1, y - drop * (1 - i / wraps * .45)]]; };
  const rear = F.vis < .4, ring = i => { const y = mid - .3 + i * dy * .95; return [[-1.45, y - .12], [0, y + .22 - .05 * i], [1.45, y + .06]]; };   // from behind: plain wraps round the head
  for (const sg of rear ? [1] : [1, -1]) for (let i = wraps; i >= 0; i--) { const a = rear ? ring(i) : edge(sg, i), b = rear ? ring(i + 1) : edge(sg, i + 1);
    c.beginPath(); M(...a[0]); Qd(...a[1], ...a[2]); L(...b[2]); Qd(...b[1], ...b[0]); c.closePath(); c.fillStyle = i % 2 ? h.colL : h.col; c.fill(); c.lineWidth = R * .04; c.strokeStyle = OUT; c.stroke();
    const q = u => { const m = (k, j) => lerp(a[k][j], b[k][j], .5), t = 1 - u; return [t * t * m(0, 0) + 2 * t * u * m(1, 0) + u * u * m(2, 0), t * t * m(0, 1) + 2 * t * u * m(1, 1) + u * u * m(2, 1)]; };
    if (o.line) { c.beginPath(); for (let k = 0; k <= 8; k++) { const z = q(k / 8); k ? L(...z) : M(...z); } c.lineWidth = R * .035; c.strokeStyle = o.line; c.stroke(); }
    if (o.dots) for (let k = 0; k < (rear ? 11 : 6); k++) { const z = P(...q(rear ? .06 + k * .088 : .14 + k * .15)); c.beginPath(); c.arc(z[0], z[1], R * .032, 0, TAU); c.fillStyle = o.dots; c.fill(); } }
  shape(); c.fillStyle = F.shade(dE + top * .62, 1.3, .34); c.fill(); c.restore();
  shape(); c.lineWidth = A.Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke();
  if (o.brooch && F.vis > .02) { c.save(); c.globalAlpha *= F.vis; const [x, y] = P(cx, mid + .3); c.translate(x, y); c.rotate(F.ang); c.scale(F.kx, 1);   // canvas y is up here (the rig flips it)
    if (o.plume) { c.beginPath(); c.moveTo(0, R * .05); c.bezierCurveTo(-R * .34, R * .5, -R * .2, R * .95, R * .16, R * 1.12); c.bezierCurveTo(R * .3, R * .75, R * .22, R * .35, 0, R * .05); c.closePath(); c.lineWidth = F.lw * .8; c.strokeStyle = OUT; c.stroke(); c.fillStyle = o.plume; c.fill();
      c.beginPath(); c.moveTo(0, R * .08); c.quadraticCurveTo(-R * .08, R * .6, R * .13, R * 1.0); c.lineWidth = R * .03; c.strokeStyle = 'rgba(150,130,150,.8)'; c.stroke(); }
    c.beginPath(); c.ellipse(0, 0, R * .15, R * .2, 0, 0, TAU); c.fillStyle = o.brooch; c.fill(); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke(); disc(c, R * .07, '#b81f3a', R * .02); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; c.beginPath(); c.arc(Math.cos(a) * R * .11, Math.sin(a) * R * .15, R * .02, 0, TAU); c.fillStyle = '#fff8e8'; c.fill(); }
    c.restore(); }
}
export const turban = (col, colD, colL, o = {}) => mkHat({ e0: .5, h: .5, r0: .98, r1: .86, dome: .35, col, colD, colL, tilt: o.tilt || 0 }, turbanD, o);
// the loose end of a turban down the back: over the back of the head from behind, at its edge from the side (call in hairTop)
export function turbanTail(Hd, S, col, colD, o = {}) {
  const rear = Hd.back > .6, g = rear ? 1 : clamp((Math.abs(Hd.fx) - .78) * 7); if (g < .05) return; const { len = 1.5, w = .3, line } = o, t = Hd.t || 0, wd = (S && S.wind) || 0, dir = rear ? 1 : -Math.sign(Hd.fx), x = rear ? .1 - Hd.fx * .7 : dir * .76, ww = w * (rear ? 1.15 : .85) * g, y1 = -len * (1 - .25 * wd);
  const P = (u, e) => [x + dir * (wd * .9 * u * u) + (Math.sin(t * 2 + u * 2.4) * .045 * u) + e * ww * (.5 + .32 * u), lerp(.4, y1, u) + .05 * e * u];
  Hd.frame(c => { const path = () => { c.beginPath(); for (let i = 0; i <= 12; i++) { const q = P(i / 12, -1); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } for (let i = 12; i >= 0; i--) { const q = P(i / 12, 1); c.lineTo(q[0], q[1]); } c.closePath(); };
    path(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); path(); c.fillStyle = col; c.fill(); c.save(); path(); c.clip();
    c.strokeStyle = colD; c.lineWidth = .04; for (const e of [-.4, .3]) { c.beginPath(); for (let i = 0; i <= 8; i++) { const q = P(i / 8, e); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); }
    if (line) for (const u of [.8, .9]) { const a = P(u, -1.2), b = P(u, 1.2); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = u < .85 ? .04 : .09; c.strokeStyle = line; c.stroke(); } c.restore(); });
}

// ── draped cloth on the body ──
// an area between two edges that depend on the angle: lo(phi), hi(phi); only the visible side is drawn, so a drape across the chest bends round the body
export function area(B, p0, p1, lo, hi, col, n = 40) {
  let run = []; const f = e => typeof e === 'function' ? e : () => e, L = f(lo), H0 = f(hi), H = p => Math.min(1, H0(p)), c = B.c;
  const flush = () => { if (run.length > 1) { const a = run[0], b = run[run.length - 1], pts = run.map(p => [p, L(p)]); for (let i = 1; i < 12; i++) pts.push([b, lerp(L(b), H(b), i / 12)]); run.slice().reverse().forEach(p => pts.push([p, H(p)])); for (let i = 11; i > 0; i--) pts.push([a, lerp(L(a), H(a), i / 12)]);
    c.beginPath(); pts.forEach((q, i) => { const z = B.pt(q[0], q[1]); i ? c.lineTo(z[0], z[1]) : c.moveTo(z[0], z[1]); }); c.closePath(); c.fillStyle = col; c.fill(); } run = []; };
  for (let i = 0; i <= n; i++) { const p = lerp(p0, p1, i / n); if (B.K(p) > -.06 && H(p) > L(p) + 1e-4) run.push(p); else flush(); } flush();
}
// a slit in the hem at the angle p (half width w, up to v = h): what is worn under it shows
export function slit(B, p, w, h, fill, line) { const e = q => h * (1 - Math.abs(q - p) / w) + .02; area(B, p - w, p + w, .03, e, fill, 24); edge(B, p - w, p + w, e, .009, line, 24); }
// the line v = e(phi) over the visible side
export function edge(B, p0, p1, e, lw, col, n = 40) { const c = B.c; let pen = false; c.beginPath(); for (let i = 0; i <= n; i++) { const p = lerp(p0, p1, i / n); if (B.K(p) > 0) { const q = B.pt(p, e(p)); pen ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); pen = true; } else pen = false; } c.lineWidth = lw; c.strokeStyle = col; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); }
// a loose end of cloth behind the body (pallu, dupatta, muffler, gamcha): from the side it hangs past the body's edge, from behind only with o.back (the costume paints what
// lies on the back). It sways with time and lifts with S.wind (0-1: a film's own wind or speed). Call in def.extra(Hd, S). Head units: y0 = the shoulder, len = down from there.
export function flowEnd(Hd, S, o = {}) {
  const t = Hd.t || 0, wd = (S && S.wind) || 0, rear = Hd.back > .6, g = rear ? (o.back ? 1 : 0) : clamp((Math.abs(Hd.fx) - .78) * 7); if (g < .05) return;
  const { y0 = -1.12, len = 2, w = .5, col, colD, border, fringe, side = 1, seed = 1 } = o, d = Hd.def, half = ((d.G && d.G.BW) || .2) * (d.bodyW || 1) / ((d.G && d.G.R) || .26), dir = rear ? side : -Math.sign(Hd.fx);
  const sw = (Math.sin(t * 2.1 + seed) * .05 + Math.sin(t * 3.7 + seed * 2) * .02) * (1 + 2 * wd), y1 = y0 - len * (1 - .3 * wd), ww = w * (rear ? 1 : .72) * g;
  const P = (u, e) => { const cx = rear ? dir * .3 : dir * half * lerp(.4, 1.0, Math.sqrt(clamp(u * 1.25))), b = cx + dir * (wd * 1.1 * u * u + .05 * u) + sw * u * 2; return [b + e * ww * (.3 + .26 * Math.sqrt(u)) + .035 * Math.sin(u * 6 + t * 2 + seed) * (.35 + wd), lerp(y0, y1, u) - .04 * e * dir]; };
  Hd.frame(c => { c.save(); const path = () => { c.beginPath(); for (let i = 0; i <= 14; i++) { const q = P(i / 14, -1); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } for (let i = 14; i >= 0; i--) { const q = P(i / 14, 1); c.lineTo(q[0], q[1]); } c.closePath(); };
    if (fringe) { c.lineCap = 'round'; for (let i = 0; i <= 5; i++) { const q = P(1, -1 + i * .4); c.beginPath(); c.moveTo(q[0], q[1] + .04); c.lineTo(q[0] + sw, q[1] - .13); c.lineWidth = .075; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .035; c.strokeStyle = fringe; c.stroke(); } }
    path(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); path(); c.fillStyle = col; c.fill(); c.save(); path(); c.clip();
    if (border) { c.beginPath(); for (let i = 0; i <= 4; i++) { const q = P(.78, -1.1 + i * .55); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } for (let i = 4; i >= 0; i--) { const q = P(.95, -1.1 + i * .55); c.lineTo(q[0], q[1]); } c.closePath(); c.fillStyle = border; c.fill(); c.lineWidth = .025; c.strokeStyle = OUT; c.stroke(); }
    c.strokeStyle = colD; c.lineWidth = .04; for (const e of [-.4, .35]) { c.beginPath(); for (let i = 0; i <= 10; i++) { const q = P(i / 10, e); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.stroke(); } c.restore(); c.restore(); });
}
// ── small things people wear ──
// a ring of house keys on the belt: swings a little (time, S is not known to the costume painter)
export const keyRing = (B, ph, v, k = 1) => B.spot(ph, v, c => { const a = Math.sin((B.t || 0) * 2.3) * .1; c.save(); c.rotate(a); c.scale(k, k); c.beginPath(); c.moveTo(0, .03); c.lineTo(0, 0); c.lineWidth = .012; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(0, -.022, .022, 0, TAU); c.lineWidth = .013; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .006; c.strokeStyle = SILV; c.stroke();
  for (const [r, col, l] of [[-.5, BRASS, .062], [.02, SILV, .072], [.5, '#c98a3a', .058]]) { c.save(); c.translate(0, -.042); c.rotate(r); c.beginPath(); c.roundRect(-.0055, -l, .011, l, .003); c.rect(.004, -l + .006, .011, .009); c.rect(.004, -l + .022, .008, .007); c.lineWidth = .009; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.fillStyle = col; c.fill(); c.beginPath(); c.arc(0, 0, .0145, 0, TAU); c.lineWidth = .009; c.stroke(); c.fill(); c.restore(); } c.restore(); });
// a pen in the shirt pocket
export const pocketPen = (B, ph, v, col = '#2c63c9') => B.spot(ph, v, c => { c.beginPath(); c.roundRect(-.009, -.01, .018, .068, .005); c.lineWidth = .008; c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill(); c.fillStyle = SILV; c.fillRect(.003, .012, .005, .04); });
// earrings at both ears: the near one only when the head turns. fn(c, sg) draws one, hanging from the origin, y up, in head units
export const ears = (Hd, fn, y = -.3) => { if (Hd.back > .6) return; for (const sg of [-1, 1]) { if (sg * Hd.fx > .35) continue; Hd.frame(c => { c.save(); c.translate(sg * (1.0 - .12 * Math.abs(Hd.fx)), y); fn(c, sg); c.restore(); }); } };
export const jhumka = (c, col = '#f0bb3c') => { c.lineJoin = 'round'; c.beginPath(); c.arc(0, 0, .065, 0, TAU); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill(); c.beginPath(); c.moveTo(-.12, -.25); c.quadraticCurveTo(-.11, -.08, 0, -.07); c.quadraticCurveTo(.11, -.08, .12, -.25); c.closePath(); c.lineWidth = .06; c.stroke(); c.fillStyle = col; c.fill();
  for (const x of [-.08, 0, .08]) { c.beginPath(); c.arc(x, -.29, .035, 0, TAU); c.lineWidth = .035; c.stroke(); c.fillStyle = '#fff6e6'; c.fill(); } };
// a low bun at the back of the head with a string of jasmine round it (pack NURSE bun + flowers): hairBack from the front and side, hairTop from behind
export function lowBun(Hd, col, colL, flowers) { Hd.frame(c => { const x = -Hd.fx * .98, y = -.22, r = .34; if (flowers) for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; c.beginPath(); c.arc(x + Math.cos(a) * (r + .07), y + Math.sin(a) * (r + .07), .1, 0, TAU); c.lineWidth = LWH(Hd) * .8; c.strokeStyle = OUT; c.stroke(); }
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
  if (flowers) for (let i = 0; i < 15; i++) { const a = i / 15 * TAU, fx = x + Math.cos(a) * (r + .07), fy = y + Math.sin(a) * (r + .07); c.beginPath(); c.arc(fx, fy, .1, 0, TAU); c.fillStyle = '#fffdf4'; c.fill(); c.beginPath(); c.arc(fx, fy, .03, 0, TAU); c.fillStyle = flowers; c.fill(); }
  c.strokeStyle = colL; c.lineWidth = .04; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * .58, .4, 2.6); c.stroke(); c.beginPath(); c.arc(x, y, r * .34, 3.6, 5.6); c.stroke(); }); }
// hair parted in the middle, combed down to both sides (women); the forehead shows as a gentle arch
export const PARTED_MID = c => { c.beginPath(); c.moveTo(-1.05, -.05); c.bezierCurveTo(-1.2, .72, -.6, 1.15, 0, 1.13); c.bezierCurveTo(.6, 1.15, 1.2, .72, 1.05, -.05); c.lineTo(.93, .12); c.quadraticCurveTo(.72, .6, 0, .86); c.quadraticCurveTo(-.72, .6, -.93, .12); c.closePath(); };
export const PARTED_LONG = c => { c.beginPath(); c.moveTo(-1.02, -1.42); c.bezierCurveTo(-1.36, -1.3, -1.3, -.6, -1.2, 0); c.bezierCurveTo(-1.22, .78, -.75, 1.22, 0, 1.2); c.bezierCurveTo(.75, 1.22, 1.22, .78, 1.2, 0); c.bezierCurveTo(1.3, -.6, 1.36, -1.3, 1.02, -1.42); c.bezierCurveTo(.8, -1.44, .68, -1.25, .74, -.98); c.quadraticCurveTo(.99, -.5, .95, .12); c.quadraticCurveTo(.72, .62, 0, .86); c.quadraticCurveTo(-.72, .62, -.95, .12); c.quadraticCurveTo(-.99, -.5, -.74, -.98); c.bezierCurveTo(-.68, -1.25, -.8, -1.44, -1.02, -1.42); c.closePath(); };
export const lashes = (c, E) => { if (E.wide < .5 && E.squint < .85 && (E.blink || 0) < .55) for (const sg of [-1, 1]) for (const d of [0, .08]) { c.beginPath(); c.moveTo(sg * (.47 + d * .4), .01 + d * .2); c.lineTo(sg * (.56 + d * .5), .08 + d * .1); c.lineWidth = .04; c.strokeStyle = OUT; c.stroke(); } };
