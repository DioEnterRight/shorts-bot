// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/bats.js: cartoon bats drawn in 2D (a small round furry ball, big rounded ears with pink insides, white eyes with pupils under heavy lids, a pink nose, small scalloped wings
// with three ribs) and shown in 3D as camera-facing instanced cards (body + two wings per bat, unlit like the puppets), plus a reusable swarm choreography.
// 2D drawing (Canvas 2D, for cards, posters or a custom atlas; frame of one bat: body diameter = 1, centre 0, 0, y down):
//   drawBat(pen, B): B = { x, y, s (body width in parent units), rot (rad, counter-clockwise), yUp (parent has y up, e.g. a card), flip (upside down),
//     wing: { a (wing lift, rad), aL, aR, open 0–1 (1 spread, 0 folded), kx (foreshortening), wrap (wrapped in its wings) },
//     eyes: 'sleepy' | 'closed' | 'wide' | 'grumpy' or { lid 0–1, tilt, look [x, y], pupil }, mouth: 'none' | 'yawn' | 'chew' | 'frown', chew (phase), yawn (0–1), ear (ear droop),
//     feet (false = none), part: 'all' | 'body', bomb: 1 = the bat carries the bat bomb on its chest (props/bat_bomb.js drawn flat) }
//   drawWing(pen, open) one wing in its own frame (shoulder = 0, 0, the wing points to +x); drawBomb(pen, { x, y, s, rot, yUp }) the bomb alone (canister centre 0, 0, clock up).
//   makePen(ctx2d, light) → pen: light = [lx, ly] direction TO the light in canvas coordinates; parts get a shadow crescent on the far side and a light rim on the near side.
// 3D:
//   batAtlas({ bomb, k }) → canvas (4 cells of 1024 px × k): body with sleepy / closed / wide-open eyes, one spread wing; drawn at runtime, no image files.
//   batMesh(ctx, { n, size, bomb, k, parent, name }) → { mesh, mat, n, put(i, x, y, z, s, rho, al, wing, v, b), hide(i), commit(), tint([r, g, b]) }: n bats as one draw call.
//     put: position (world m), s = scale (× size), rho = roll of the card (rad), al = wing angle (rad, + = up), wing = wing scale 0–1 (0 = folded away), v = atlas eye cell 0–2, b = brightness.
//     size = body width in m (BAT_SIZE = 0.11, a comic scale that still reads on a phone). Call commit() after the puts of a frame.
//   swarm(ctx, o) → { mesh, bats, n, update(t) }: the choreography below, every bat a pure function of t (renders may jump in time). The bats launch one after another
//     (t0 + spread · r^1.25), stream along o.path, optionally circle a point (o.circle), then the first o.land bats land on o.spots and sit with folded wings (blinking now and then)
//     while the rest fly out to o.exits and vanish. Options:
//       n (240), seed (1), size (BAT_SIZE), bomb (false), k (atlas scale, 1 = 4096 px wide), parent,
//       path [[x, y, z], …] (≥ 2 points; the stream starts at the first), circle { c: [x, y, z], r (2.5), y: [low, high] (default c.y … c.y + 4), turns (1.6) } or null,
//       spots [[x, y, z], …] (card centres of sitting bats: about 0.6 · size above the perch), land (number of bats that land, default = spots; more than the spots share them with small offsets),
//       approach (1.5 m: the landing run-in comes from the side away from the swarm centre and from above), exits [[x, y, z], …] (default: a fan 30 m beyond the end, 10–24 m up),
//       t0 (0 s), spread (3 s), dur { path: 2, circle: 3, land: 1.1, out: 3.5 } (s; each bat varies ±15 %), ground (0: flying bats stay 0.3 m above it),
//       bright(x, y, z) → 0–1 (e.g. silhouettes in a dark tunnel), nearFade (true: cards shrink away within 1.3–2.7 m of the camera, so none fills the lens).
// Light: the cards are unlit (exact canvas colours, alpha 0 = the puppet mask, like ctx.puppetMaterial); match a dark state with tint(), e.g. [.72, .76, .95] at night, [.97, .93, .96] at dusk.
// demo: ?m=props/bats (world/showcase.js in the 'dawn' state, front = +Z): a roost (a timber beam on two posts); the swarm streams in from behind on the left, circles in front of the beam,
//   14 bats land on the beam, the rest fly off.  t0–3 sheet (swarm time 5.2 s) · t4–6 light strip (yard, grey, moon) · t7 four single bats close (wings up, wings down + wide eyes,
//   folded + blinking, carrying the bomb) · t8 the stream arriving (2.0 s) · t9 the vortex (5.2 s) · t10 the roost after landing (10.5 s).
import * as THREE from 'three';
import { rng, clamp, lerp, sst } from '../core/util.js';

// ══ 2D: the pen (a minimal port of the cartoon pen: parts with a light side) ══
// Paths are functions c => {…} that START with moveTo and never call beginPath. pen.u = the drawing unit in the current coordinates (line widths scale with it).
const INK = '#17161a', TAU = Math.PI * 2, SH_C = [.80, .76, .90], RIMC = [255, 249, 218];   // ink, shadow on colour (multiplied), light rim
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
export function makePen(g, light = [.62, -.78]) {
  const pen = { g, u: 1, light };
  // direction to the light in local coordinates (compensates rotation and mirroring)
  pen.loc = () => { const m = g.getTransform(), det = (m.a * m.d - m.b * m.c) || 1, x = (m.d * pen.light[0] - m.c * pen.light[1]) / det, y = (-m.b * pen.light[0] + m.a * pen.light[1]) / det, n = Math.hypot(x, y) || 1; return [x / n, y / n]; };
  pen.ink = (w = .06, col = INK) => { g.strokeStyle = col; g.lineWidth = w * pen.u; g.lineJoin = g.lineCap = 'round'; g.stroke(); };
  const pass = (F, n) => rgb(F.map(v => Math.round(255 * Math.pow(v, 1 / n))));
  // shadow crescent on the side away from the light: the shape minus the shape moved toward the light, in 4 steps (soft inner edge); called inside the part's clip
  pen.shade = (path, F = SH_C, s = .13, n = 4) => { const [lx, ly] = pen.loc(), u = pen.u; g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = pass(F, n);
    for (let i = 0; i < n; i++) { const d = s * u * (.68 + .64 * i / (n - 1)); g.beginPath(); g.rect(-60 * u, -60 * u, 120 * u, 120 * u); g.save(); g.translate(lx * d, ly * d); path(g); g.restore(); g.fill('evenodd'); } g.restore(); };
  // light line just inside the outline on the light side (the outline moved away from the light, clipped by the part)
  pen.rim = (path, { col = RIMC, a = .5, d = .056, w = .028 } = {}) => { const [lx, ly] = pen.loc(), u = pen.u; g.save(); g.translate(-lx * d * u, -ly * d * u); g.lineJoin = g.lineCap = 'round'; g.beginPath(); path(g);
    g.strokeStyle = rgb(col, a * .4); g.lineWidth = w * u * 1.9; g.stroke(); g.strokeStyle = rgb(col, a); g.lineWidth = w * u; g.stroke(); g.restore(); };
  // a part: fill → (inside its clip) texture, shade, rim → outline
  pen.part = (path, fill, o = {}) => { const { lw = .06, tex, sh = SH_C, s, rim = {}, col = INK } = o;
    g.beginPath(); path(g); g.fillStyle = fill; g.fill();
    g.save(); g.beginPath(); path(g); g.clip(); if (tex) { g.save(); tex(g); g.restore(); } if (sh) pen.shade(path, sh, s); if (rim) pen.rim(path, rim); g.restore();
    if (lw) { g.beginPath(); path(g); pen.ink(lw, col); } };
  return pen;
}
// painted strokes (fur): short two-tone curves, always the same (seeded rng)
function hatch(g, R, x0, y0, x1, y1, n, len, ang, spread, cols, w, a0 = .3, a1 = .8) {
  g.save(); g.lineCap = 'round';
  for (let i = 0; i < n; i++) { const x = lerp(x0, x1, R()), y = lerp(y0, y1, R()), l = len * (.5 + R()), a = ang + (R() - .5) * spread, k = (R() - .5) * .5 * l, cx = Math.cos(a), sy = Math.sin(a);
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + cx * l * .5 - sy * k, y + sy * l * .5 + cx * k, x + cx * l, y + sy * l); g.strokeStyle = cols[(R() * cols.length) | 0]; g.globalAlpha = lerp(a0, a1, R()); g.lineWidth = w * (.6 + R() * .8); g.stroke(); }
  g.restore();
}

// ══ 2D: the bat ══
export const BAT = { fur: '#4a3a36', furD: '#2e2425', furL: '#7a655f', belly: '#6a5550', ear: '#dba5a1', earD: '#b57c82', wing: '#5e4842', wingD: '#33272a', wingL: '#866a61', nose: '#f0a0a8', lid: '#8d726a', OL: .085, SHX: .4, SHY: -.02, WLEN: 1.43 };
const EYES = { sleepy: { lid: .52, tilt: 0, look: [0, .25] }, closed: { lid: 1, tilt: 0 }, wide: { lid: 0, tilt: 0, pupil: .046, look: [0, 0] }, grumpy: { lid: .44, tilt: .4, look: [0, .3] } };
const L2 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// wing spread (WF) and folded (WC): root at the top, wrist with a little claw, 4 points (the first = the tip), root at the bottom
const WF = { r0: [0, -.09], w: [.46, -.34], t: [[1.43, -.1], [1.2, .3], [.82, .47], [.42, .45]], r1: [0, .24] }, WC = { w: [.12, -.2], t: [[.21, .5], [.16, .5], [.1, .47], [.05, .42]] };
// wing in its own frame: pivot (shoulder) = 0, 0, the wing points to +x, y down
export function drawWing(pen, open = 1) {
  const g = pen.g, k = clamp(open), r0 = WF.r0, r1 = WF.r1, w = L2(WC.w, WF.w, k), t = WF.t.map((p, i) => L2(WC.t[i], p, k));
  const sc = (a, b, q) => { const m = L2([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], w, q); return m; };
  const path = c => { c.moveTo(r0[0], r0[1]); c.quadraticCurveTo(w[0] * .42, w[1] * 1.1, w[0] - .03, w[1] + .012); c.lineTo(w[0] - .035, w[1] - .1 * (.45 + .55 * k)); c.lineTo(w[0] + .055, w[1] - .012);
    c.quadraticCurveTo((w[0] + t[0][0]) / 2, (w[1] + t[0][1]) / 2 - .13 * k, t[0][0], t[0][1]);
    for (let i = 0; i < 3; i++) { const m = sc(t[i], t[i + 1], .36 * k + .05); c.quadraticCurveTo(m[0], m[1], t[i + 1][0], t[i + 1][1]); }
    const m = sc(t[3], r1, .3 * k + .05); c.quadraticCurveTo(m[0], m[1], r1[0], r1[1]); c.closePath(); };
  pen.part(path, BAT.wing, { lw: BAT.OL, sh: SH_C, s: .11, rim: { col: [255, 224, 204], a: .3, d: .04, w: .026 }, tex: () => { g.save(); g.lineCap = 'round';
    const gr = g.createLinearGradient(0, 0, .6, 0); gr.addColorStop(0, 'rgba(26,18,20,.42)'); gr.addColorStop(1, 'rgba(26,18,20,0)'); g.fillStyle = gr; g.fillRect(-.1, -.6, .8, 1.3);
    for (let i = 1; i < 4; i++) { const e = t[i], cx = (w[0] + e[0]) / 2 + (e[1] - w[1]) * .06, cy = (w[1] + e[1]) / 2 - (e[0] - w[0]) * .06;
      g.beginPath(); g.moveTo(w[0], w[1]); g.quadraticCurveTo(cx, cy, e[0], e[1]); g.strokeStyle = BAT.wingD; g.lineWidth = .04; g.stroke();
      g.beginPath(); g.moveTo(w[0] + .012, w[1] - .016); g.quadraticCurveTo(cx + .012, cy - .016, e[0], e[1] - .02); g.strokeStyle = BAT.wingL; g.globalAlpha = .45; g.lineWidth = .014; g.stroke(); g.globalAlpha = 1; }
    g.beginPath(); g.moveTo(r0[0], r0[1] + .05); g.quadraticCurveTo(w[0] * .45, w[1] * .92, w[0], w[1] + .03); g.strokeStyle = BAT.wingD; g.lineWidth = .062; g.stroke(); g.restore(); } });
}
const earPath = c => { c.moveTo(.15, -.4); c.bezierCurveTo(.12, -.68, .28, -.9, .45, -.86); c.bezierCurveTo(.63, -.81, .63, -.44, .46, -.2); c.closePath(); };
const earIn = c => { c.moveTo(.25, -.44); c.bezierCurveTo(.22, -.62, .33, -.78, .43, -.76); c.bezierCurveTo(.53, -.73, .53, -.5, .44, -.36); c.closePath(); };
const wrapPath = c => { c.moveTo(.37, -.14); c.bezierCurveTo(.67, -.05, .69, .4, .1, .75); c.bezierCurveTo(.02, .57, -.12, .35, -.07, .175); c.quadraticCurveTo(.2, .1, .37, -.14); c.closePath(); };
const FZ = (() => { const R = rng(41), a = []; for (let i = 0; i < 64; i++) a.push({ a: (i + R() * .7) / 64 * TAU, l: .014 + R() * .034, w: .026 + R() * .016, tw: .16 + R() * .2 }); return a; })();
const FZ2 = (() => { const R = rng(43), a = []; for (let i = 0; i < 26; i++) a.push({ a: (i + R() * .8) / 26 * TAU, w: .02 + R() * .016, tw: .2 + R() * .3 }); return a; })();

function batEye(pen, sd, E) {
  const g = pen.g, r = .135, lid = clamp(E.lid ?? .5), tilt = E.tilt || 0, pr = E.pupil ?? .064, m = r - pr - .014;
  g.save(); g.translate(sd * .185, -.1);
  g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = '#fbfaf6'; g.fill();
  g.save(); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.clip();
  if (lid < .97) { const px = clamp(E.look?.[0] || 0, -1, 1) * m, py = clamp(E.look?.[1] || 0, -1, 1) * m; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(px + pr * .36, py - pr * .42, pr * .3, 0, TAU); g.fillStyle = '#fff'; g.fill(); }
  if (lid > .02) { const yl = -r + 2 * r * Math.min(lid, 1.02); g.rotate(-sd * tilt); g.fillStyle = BAT.lid; g.fillRect(-r * 2, -r * 3, r * 4, r * 3 + yl); if (lid < .97) { g.beginPath(); g.moveTo(-r * 1.7, yl); g.lineTo(r * 1.7, yl); g.strokeStyle = INK; g.lineWidth = .052; g.stroke(); } }
  g.restore();
  g.beginPath(); g.arc(0, 0, r, 0, TAU); pen.ink(.046);
  if (lid >= .97) { g.beginPath(); g.moveTo(-r * .74, r * .12); g.quadraticCurveTo(0, r * .92, r * .74, r * .12); pen.ink(.044); }   // closed eye: a small arc on the lid
  g.restore();
}

export function drawBat(pen, B = {}) {
  const g = pen.g, s = B.s ?? 1, u0 = pen.u, W = B.wing || {}, open = W.open ?? 1, body = B.part !== 'wing', E = typeof B.eyes === 'string' ? EYES[B.eyes] : (B.eyes || EYES.sleepy), OL = BAT.OL;
  g.save(); g.translate(B.x || 0, B.y || 0); if (B.yUp) { g.rotate(B.rot || 0); g.scale(s, -s); } else { g.rotate(-(B.rot || 0)); g.scale(s, s); } pen.u = 1;
  if (B.flip) g.rotate(Math.PI);
  if (B.part !== 'body' && !(W.wrap > .5)) for (const sd of [-1, 1]) { const a = lerp(0, (sd < 0 ? W.aL : W.aR) ?? W.a ?? 0, clamp(open * 1.5));
    g.save(); g.translate(sd * BAT.SHX, BAT.SHY); g.scale(sd, 1); g.rotate(-a); g.scale(W.kx ?? 1, 1); drawWing(pen, open); g.restore(); }
  if (body) {
    for (const sd of [-1, 1]) { g.save(); g.scale(sd, 1); g.translate(.3, -.33); g.rotate(B.ear || 0); g.translate(-.3, .33);                                 // ears
      pen.part(earPath, BAT.fur, { lw: OL, sh: SH_C, s: .08, rim: { col: [255, 226, 205], a: .28, d: .04, w: .024 }, tex: () => { g.beginPath(); earIn(g); g.fillStyle = BAT.ear; g.fill();
        g.save(); g.beginPath(); earIn(g); g.clip(); g.translate(.05, .03); g.beginPath(); g.rect(-1, -2, 3, 3); earIn(g); g.fillStyle = BAT.earD; g.globalAlpha = .55; g.fill('evenodd'); g.restore(); } }); g.restore(); }
    if (B.feet !== false) for (const sd of [-1, 1]) for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(sd * .15, .44); g.lineTo(sd * .15 + j * .05, .6 - Math.abs(j) * .015); pen.ink(.045); }   // feet
    g.beginPath(); g.arc(0, 0, .5, 0, TAU); g.fillStyle = INK; g.fill();                                                                                          // outline + furry strokes outward
    g.save(); g.lineCap = 'round'; g.strokeStyle = INK; for (const f of FZ) { g.beginPath(); g.moveTo(Math.cos(f.a) * .45, Math.sin(f.a) * .45); g.lineTo(Math.cos(f.a + f.tw) * (.5 + f.l), Math.sin(f.a + f.tw) * (.5 + f.l)); g.lineWidth = f.w; g.stroke(); } g.restore();
    const ball = c => { c.moveTo(.5 - OL * .62, 0); c.arc(0, 0, .5 - OL * .62, 0, TAU); c.closePath(); };
    pen.part(ball, BAT.fur, { lw: 0, sh: SH_C, s: .15, rim: { col: [255, 226, 205], a: .3, d: .05, w: .03 }, tex: () => {
      g.beginPath(); g.ellipse(0, .215, .31, .255, 0, 0, TAU); g.fillStyle = BAT.belly; g.globalAlpha = .55; g.fill(); g.beginPath(); g.ellipse(0, .225, .26, .21, 0, 0, TAU); g.globalAlpha = 1; g.fill();
      hatch(g, rng(7), -.44, -.46, .44, -.2, 16, .08, Math.PI / 2, .9, [BAT.furD, BAT.furL], .018, .25, .6); hatch(g, rng(8), -.46, -.2, .46, .46, 34, .08, Math.PI / 2, 1.2, [BAT.furD, BAT.furL, BAT.furL], .017, .2, .5); } });
    g.save(); g.lineCap = 'round'; g.strokeStyle = BAT.fur; for (const f of FZ2) { g.beginPath(); g.moveTo(Math.cos(f.a) * .42, Math.sin(f.a) * .42); g.lineTo(Math.cos(f.a + f.tw) * .492, Math.sin(f.a + f.tw) * .492); g.lineWidth = f.w; g.stroke(); } g.restore();   // fur over the outline
    for (const sd of [-1, 1]) batEye(pen, sd, E);
    g.beginPath(); g.ellipse(0, .07, .046, .033, 0, 0, TAU); g.fillStyle = BAT.nose; g.fill(); pen.ink(.022);
    const m = B.mouth || 'none';
    if (m === 'yawn') { const k = B.yawn ?? 1, ry = .05 + .1 * k, cy = .16 + ry, mp = () => { g.beginPath(); g.ellipse(0, cy, .075 + .05 * k, ry, 0, 0, TAU); };
      mp(); g.fillStyle = '#5b1622'; g.fill(); g.save(); mp(); g.clip(); g.beginPath(); g.ellipse(0, cy + ry * .62, .075, ry * .5, 0, 0, TAU); g.fillStyle = '#ea7684'; g.fill(); g.restore(); mp(); pen.ink(.032);
      for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * .05 - .026, cy - ry * .86); g.lineTo(sd * .05 + .026, cy - ry * .86); g.lineTo(sd * .05, cy - ry * .86 + .07 * k + .012); g.closePath(); g.fillStyle = '#fff'; g.fill(); pen.ink(.014); } }
    else if (m === 'chew') { const ph = B.chew || 0, dx = .028 * Math.sin(ph); g.beginPath(); g.moveTo(-.075 + dx, .165); g.quadraticCurveTo(dx, .215 + .016 * Math.sin(ph * 2), .075 + dx, .165); pen.ink(.032);
      g.beginPath(); g.arc(.2 * Math.sign(Math.sin(ph) || 1), .19, .05 * Math.abs(Math.sin(ph)), 0, TAU); g.fillStyle = BAT.furL; g.globalAlpha = .35; g.fill(); g.globalAlpha = 1; }
    else if (m === 'frown') { g.beginPath(); g.moveTo(-.06, .2); g.quadraticCurveTo(0, .15, .06, .2); pen.ink(.03); }
    if (W.wrap > .5) for (const sd of [-1, 1]) { g.save(); g.scale(sd, 1); pen.part(wrapPath, BAT.wing, { lw: OL * .85, sh: SH_C, s: .1, rim: { col: [255, 224, 204], a: .3, d: .04, w: .024 }, tex: () => { g.lineCap = 'round'; g.strokeStyle = BAT.wingD; g.lineWidth = .034;
      g.beginPath(); g.moveTo(.4, -.08); g.quadraticCurveTo(.5, .3, .13, .68); g.stroke(); g.beginPath(); g.moveTo(.38, -.08); g.quadraticCurveTo(.3, .28, .1, .62); g.stroke(); } }); g.restore(); }
    if (B.bomb) { for (const sd of [-1, 1]) { const sp = () => { g.beginPath(); g.moveTo(sd * .22, .39); g.quadraticCurveTo(sd * .43, .3, sd * .455, -.03); }; sp(); pen.ink(.088); sp(); pen.ink(.05, BOMB.strap); }   // straps over the shoulders
      drawBomb(pen, { x: 0, y: .49, s: .54 }); }
  }
  pen.u = u0; g.restore();
}

// ══ the bat bomb, flat (props/bat_bomb.js in 3D): frame = canister width 1, canister centre 0, 0, y down; the clock stands on top (y < 0) ══
export const BOMB = { can: '#737843', canD: '#494c29', canL: '#9ea463', band: '#e9bd2f', strap: '#cfa26a', strapD: '#8a6234', clock: '#d63a2d', clockD: '#8f1f1a', face: '#fbf3df', bell: '#edbd3e' };
const canPath = c => { c.moveTo(-.27, -.23); c.lineTo(.27, -.23); c.bezierCurveTo(.56, -.23, .56, .23, .27, .23); c.lineTo(-.27, .23); c.bezierCurveTo(-.56, .23, -.56, -.23, -.27, -.23); c.closePath(); };
export function drawBomb(pen, B = {}) {
  const g = pen.g, s = B.s ?? 1, u0 = pen.u, LW = .075;
  g.save(); g.translate(B.x || 0, B.y || 0); if (B.yUp) { g.rotate(B.rot || 0); g.scale(s, -s); } else { g.rotate(-(B.rot || 0)); g.scale(s, s); } pen.u = 1;
  for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(sd * .1, -.3); g.lineTo(sd * .13, -.2); pen.ink(.06); }                                       // clock feet
  pen.part(canPath, BOMB.can, { lw: LW, sh: SH_C, s: .1, rim: { col: [255, 244, 200], a: .4, d: .04, w: .03 }, tex: () => {
    g.fillStyle = BOMB.canD; g.globalAlpha = .5; g.fillRect(-.6, .1, 1.2, .2); g.globalAlpha = 1;
    g.fillStyle = BOMB.band; g.fillRect(-.075, -.3, .15, .6); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(-.075, .1, .15, .2);
    for (const sd of [-1, 1]) { g.fillStyle = BOMB.strap; g.fillRect(sd * .27 - .05, -.3, .1, .6); g.fillStyle = BOMB.strapD; g.fillRect(sd * .27 - .05, .1, .1, .2); g.fillRect(sd * .27 - .028, -.1, .056, .075);
      g.strokeStyle = INK; g.lineWidth = .026; g.beginPath(); g.moveTo(sd * .27 - .05, -.3); g.lineTo(sd * .27 - .05, .3); g.moveTo(sd * .27 + .05, -.3); g.lineTo(sd * .27 + .05, .3); g.stroke(); }
    g.strokeStyle = INK; g.lineWidth = .022; g.beginPath(); g.moveTo(-.075, -.3); g.lineTo(-.075, .3); g.moveTo(.075, -.3); g.lineTo(.075, .3); g.stroke(); } });
  for (const sd of [-1, 1]) { g.beginPath(); g.arc(sd * .135, -.615, .075, Math.PI, TAU); g.closePath(); g.fillStyle = BOMB.bell; g.fill(); pen.ink(.045); }   // bells
  g.beginPath(); g.moveTo(0, -.6); g.lineTo(0, -.69); pen.ink(.04); g.beginPath(); g.arc(0, -.7, .03, 0, TAU); g.fillStyle = INK; g.fill();                 // hammer
  const ring = c => { c.moveTo(.2, -.4); c.arc(0, -.4, .2, 0, TAU); c.closePath(); };
  pen.part(ring, BOMB.clock, { lw: LW, sh: SH_C, s: .07, rim: { col: [255, 226, 205], a: .4, d: .035, w: .026 }, tex: () => { g.beginPath(); g.arc(0, -.4, .132, 0, TAU); g.fillStyle = BOMB.face; g.fill(); g.strokeStyle = INK; g.lineWidth = .03; g.stroke();
    g.lineCap = 'round'; g.lineWidth = .034; g.beginPath(); g.moveTo(0, -.4); g.lineTo(0, -.49); g.moveTo(0, -.4); g.lineTo(.062, -.37); g.stroke(); } });
  pen.u = u0; g.restore();
}

// ══ 3D: atlas and instanced camera-facing cards ══
export const BAT_SIZE = .11;   // body width (m)
// atlas layout (px): cell, body ball diameter, body centre in a cell, wing pivot (shoulder) in the wing cell; the light comes from the upper right
const CELL_PX = 1024, BALL_PX = 560, BALL_C = [512, 572], WING_PIV = [60, 512], LIGHT = [.62, -.78];
export function batAtlas({ bomb = false, k = 1 } = {}) {
  const c = CELL_PX, cv = document.createElement('canvas'); cv.width = Math.round(4 * c * k); cv.height = Math.round(c * k); const g = cv.getContext('2d'), pen = makePen(g, LIGHT); g.setTransform(k, 0, 0, k, 0, 0);
  ['sleepy', 'closed', 'wide'].forEach((e, i) => drawBat(pen, { x: i * c + BALL_C[0], y: BALL_C[1], s: BALL_PX, part: 'body', eyes: e, ear: e === 'wide' ? -.1 : e === 'closed' ? .1 : .04, ...(bomb ? { bomb: 1 } : {}) }));
  g.save(); g.translate(3 * c + WING_PIV[0], WING_PIV[1]); g.scale(BALL_PX, BALL_PX); pen.u = 1; drawWing(pen, 1); g.restore();
  return cv;
}
// card shader: three quads per instance (body, wing right, wing left) offset in view space, so they always face the camera; unlit, writes the inverse-tonemapped colour and alpha 0
const shaders = size => { const CELL = CELL_PX / BALL_PX * size, PIV = WING_PIV[0] / CELL_PX * CELL, SHX = 224 / BALL_PX * size, SHY = -71 / BALL_PX * size, f = v => v.toFixed(5);
  return { CELL, PIV, VS: `attribute vec2 aCorner; attribute float aPart; attribute vec3 iPos; attribute vec4 iA; attribute float iVar; attribute float iB; varying vec2 vUv; varying float vB;
void main(){ float s = iA.x, rho = iA.y, al = iA.z, wg = iA.w; vec2 p; vB = iB;
  if (aPart < .5) { p = aCorner; vUv = vec2((iVar + uv.x) * .25, uv.y); }
  else { float sg = aPart < 1.5 ? 1. : -1.; vec2 r = vec2(aCorner.x * cos(al) - aCorner.y * sin(al), aCorner.x * sin(al) + aCorner.y * cos(al)) * wg;
    p = vec2(sg * (${f(SHX)} + r.x), ${f(SHY)} + r.y); vUv = vec2(.75 + uv.x * .25, uv.y); }
  vec2 q = vec2(p.x * cos(rho) - p.y * sin(rho), p.x * sin(rho) + p.y * cos(rho)) * s;
  vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += q; gl_Position = projectionMatrix * mv; }`,
    FS: `uniform sampler2D map; uniform float expo; uniform vec3 tint; varying vec2 vUv; varying float vB;
void main(){ vec4 t = texture2D(map, vUv); if (t.a < .42) discard; vec3 c = min(t.rgb * tint * vB, vec3(.972)); gl_FragColor = vec4(-log(1. - c) / expo, 0.); }` }; };
export function batMesh(ctx, { n = 64, size = BAT_SIZE, bomb = false, k = 1, parent, name = 'bats' } = {}) {
  const tex = new THREE.CanvasTexture(batAtlas({ bomb, k })); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const S = shaders(size), hb = S.CELL / 2, corners = [], parts = [], uvs = [], idx = [];
  const quad = (part, x0, x1, y0, y1) => { const b = corners.length / 2; corners.push(x0, y0, x1, y0, x1, y1, x0, y1); parts.push(part, part, part, part); uvs.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  quad(0, -hb, hb, -hb, hb); quad(1, -S.PIV, S.CELL - S.PIV, -hb, hb); quad(2, -S.PIV, S.CELL - S.PIV, -hb, hb);   // body (corner in m from the cell centre), wing (x from the shoulder along the wing)
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = n;
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36), 3)); g.setAttribute('aCorner', new THREE.Float32BufferAttribute(corners, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(parts, 1)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); g.setIndex(idx);
  const iPos = new Float32Array(n * 3), iA = new Float32Array(n * 4), iVar = new Float32Array(n), iB = new Float32Array(n);
  const aPos = new THREE.InstancedBufferAttribute(iPos, 3), aA = new THREE.InstancedBufferAttribute(iA, 4), aVar = new THREE.InstancedBufferAttribute(iVar, 1), aB = new THREE.InstancedBufferAttribute(iB, 1);
  g.setAttribute('iPos', aPos); g.setAttribute('iA', aA); g.setAttribute('iVar', aVar); g.setAttribute('iB', aB);
  const mat = new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, expo: ctx.U.expo, tint: { value: new THREE.Color(1, 1, 1) } }, vertexShader: S.VS, fragmentShader: S.FS, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.name = name; (parent === undefined ? ctx.scene : parent)?.add(mesh);
  const put = (i, x, y, z, s, rho, al, wing, v, b = 1) => { iPos[i * 3] = x; iPos[i * 3 + 1] = y; iPos[i * 3 + 2] = z; iA[i * 4] = s; iA[i * 4 + 1] = rho; iA[i * 4 + 2] = al; iA[i * 4 + 3] = wing; iVar[i] = v; iB[i] = b; };
  for (let i = 0; i < n; i++) put(i, 0, -500, 0, 0, 0, 0, 0, 0, 0);
  return { mesh, mat, n, put, hide: i => put(i, 0, -500, 0, 0, 0, 0, 0, 0, 0), commit() { aPos.needsUpdate = aA.needsUpdate = aVar.needsUpdate = aB.needsUpdate = true; }, tint(c) { mat.uniforms.tint.value.setRGB(c[0], c[1], c[2]); } };
}

// ══ 3D: the swarm (options in the header) ══
export function swarm(ctx, o = {}) {
  const n = o.n ?? 240, R = rng(o.seed ?? 1), size = o.size ?? BAT_SIZE, BM = batMesh(ctx, { n, size, bomb: o.bomb, k: o.k ?? 1, parent: o.parent, name: 'swarm' }), V = THREE.Vector3;
  const D = { path: 2, circle: 3, land: 1.1, out: 3.5, ...(o.dur || {}) }, t0 = o.t0 ?? 0, spread = o.spread ?? 3, ground = o.ground ?? 0, nearFade = o.nearFade ?? true;
  const path = new THREE.CatmullRomCurve3((o.path || [[-12, 6, -24], [-4, 3.5, -8], [0, 2.5, 0]]).map(p => new V(...p)), false, 'centripetal'), end = path.getPoint(1), start = path.getPoint(0);
  const C = o.circle ? { c: new V(...o.circle.c), r: o.circle.r ?? 2.5, y0: o.circle.y?.[0] ?? o.circle.c[1], y1: o.circle.y?.[1] ?? o.circle.c[1] + 4, turns: o.circle.turns ?? 1.6 } : null;
  const hub = C ? C.c : end, away = end.clone().sub(start).setY(0).normalize(), UP = new V(0, 1, 0);
  const spots = (o.spots || []).map(p => new V(...p)), nLand = spots.length ? Math.min(n, o.land ?? spots.length) : 0, appr = o.approach ?? 1.5;
  const exits = o.exits ? o.exits.map(p => new V(...p)) : Array.from({ length: 24 }, (_, i) => hub.clone().addScaledVector(away.clone().applyAxisAngle(UP, (i / 23 - .5) * 2.2), 30).setY(hub.y + 10 + 14 * ((i * 7) % 24) / 23));
  const lerpR = (a, b) => lerp(a, b, R()), B = [];
  for (let i = 0; i < n; i++) {
    const b = { e: t0 + spread * Math.pow(R(), 1.25), dP: D.path * lerpR(.85, 1.15), dC: D.circle * lerpR(.85, 1.15), dL: D.land * lerpR(.85, 1.15), dO: D.out * lerpR(.85, 1.15),
      th0: R() * TAU, turns: C ? C.turns * lerpR(.8, 1.25) : 0, r1: C ? C.r * lerpR(.9, 1.35) : 0, y1: C ? lerpR((C.y0 + C.y1) / 2, C.y1) : 0, j: [(R() - .5) * 2, (R() - .5) * 2, (R() - .5) * 2],
      big: R() < .1 ? 1.9 : 1, ff: lerpR(6.5, 9.5), fp: R() * TAU, zParam: lerpR(.9, 1.3), wf: [lerpR(.6, 1.5), lerpR(.6, 1.5)], ex: exits[(R() * exits.length) | 0].clone().add(new V((R() - .5) * 6, (R() - .5) * 4, (R() - .5) * 6)) };
    if (i < nLand) { const s = spots[i % spots.length]; b.spot = i < spots.length ? s.clone() : s.clone().add(new V((R() - .5) * size, (R() - .5) * size * .4, (R() - .5) * size));
      const d = b.spot.clone().sub(hub).setY(0); if (d.lengthSq() < 1e-6) d.copy(away); d.normalize(); b.ap = b.spot.clone().addScaledVector(d, appr).add(new V(0, appr * .5, 0)); }
    B.push(b); }
  const h0 = new V(), s0 = new V(), tg = new V(), q1 = new V(), q2 = new V();
  // the last leg starts at the end of the stream (or of the circle) with its tangent
  const legStart = b => { if (C) { const th = b.th0 + TAU * b.turns; s0.set(C.c.x + b.r1 * Math.cos(th), b.y1, C.c.z + b.r1 * Math.sin(th)); tg.set(-Math.sin(th) * 6, 1.5, Math.cos(th) * 6); }
    else { s0.copy(end); path.getTangent(1, tg).multiplyScalar(6); } };
  // where(b, t, out) → spread around the bat's lane, −1 = not launched yet or gone, −2 = sitting on its spot
  function where(b, t, out) { let tau = t - b.e; if (tau < 0) return -1;
    if (tau < b.dP) { const w = tau / b.dP; path.getPoint(Math.min(1, w * (.55 + .45 * w)), out);   // 1 stream along the path (accelerating); with a circle it bends into the bat's entry point
      if (C) out.lerp(h0.set(C.c.x + C.r * Math.cos(b.th0), C.y0, C.c.z + C.r * Math.sin(b.th0)), sst(.55, 1, w)); return lerp(1.5, .5, w * w); }
    tau -= b.dP;
    if (C) { if (tau < b.dC) { const w = tau / b.dC, th = b.th0 + TAU * b.turns * w, r = lerp(C.r, b.r1, w); out.set(C.c.x + r * Math.cos(th), lerp(C.y0, b.y1, Math.pow(w, 1.15)), C.c.z + r * Math.sin(th)); return .4 + .3 * w; }
      tau -= b.dC; }   // 2 a rising spiral around the point
    legStart(b);
    if (b.spot) { if (tau >= b.dL) { const ts = tau - b.dL; out.copy(b.spot); out.y += .03 * Math.exp(-7 * ts) * Math.sin(38 * ts); return -2; }   // 3a landing: s0 → run-in point → spot (eased), then sitting
      const w = tau / b.dL, e = Math.pow(w * w * (3 - 2 * w), 1.6), u = 1 - e; out.copy(s0).multiplyScalar(u * u).addScaledVector(b.ap, 2 * u * e).addScaledVector(b.spot, e * e); return .6 * u; }
    if (tau < b.dO) { const w = tau / b.dO, u = 1 - w; q1.copy(s0).add(tg); q2.copy(s0).lerp(b.ex, .5); q2.y = b.ex.y;   // 3b flying out: cubic Bezier from the last tangent to the exit, widening
      out.copy(s0).multiplyScalar(u * u * u).addScaledVector(q1, 3 * u * u * w).addScaledVector(q2, 3 * u * w * w).addScaledVector(b.ex, w * w * w); return .7 + 7 * w; }
    return -1; }
  const P = new V(), P2 = new V(), cp = new V(), cr = new V();
  function update(t) {
    const cam = ctx.camera; cam.updateMatrixWorld(); cp.setFromMatrixPosition(cam.matrixWorld); cr.setFromMatrixColumn(cam.matrixWorld, 0);
    for (let i = 0; i < n; i++) { const b = B[i], k = where(b, t, P);
      if (k === -1) { BM.hide(i); continue; }
      const br = o.bright ? o.bright(P.x, P.y, P.z) : 1;
      if (k === -2) { BM.put(i, P.x, P.y, P.z, b.zParam, .06 * Math.sin(b.fp), .12 + .65 * Math.sin(TAU * b.ff * t + b.fp), 0, Math.sin(t * 1.3 + b.fp * 3.1) > .96 ? 1 : 0, br); continue; }
      if (where(b, t + .03, P2) < -1) P2.copy(P);
      const wob = .28 * Math.sin(t * b.wf[0] * 2.2 + b.fp), wob2 = .28 * Math.sin(t * b.wf[1] * 2.2 + b.fp * 1.7), kk = k * .55 * b.big;
      const x = P.x + (b.j[0] + wob) * kk, z = P.z + (b.j[2] + wob) * kk, y = Math.max(P.y + (b.j[1] + wob2) * kk * .8, b.spot ? Math.min(b.spot.y, ground + .3) : ground + .3);
      const near = Math.hypot(x - cp.x, y - cp.y, z - cp.z), s = b.zParam * (nearFade ? clamp((near - 1.3) / 1.4) : 1);
      const vx = (P2.x - P.x) * cr.x + (P2.z - P.z) * cr.z, vl = P2.distanceTo(P) + 1e-6;
      BM.put(i, x, y, z, s, -.42 * Math.tanh(vx / vl * 1.6) + .15 * Math.sin(t * 3.1 + b.fp), .12 + .62 * Math.sin(TAU * b.ff * t + b.fp), 1, b.spot && t - b.e > b.dP + (C ? b.dC : 0) ? 2 : 0, br); }
    BM.commit(); }
  return { mesh: BM.mesh, bats: BM, n, update };
}

// ── demo: ?m=props/bats on the sheet stage (world/showcase.js, 'dawn'); views listed in the header ──
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), M = await import('../kit/mat.js');
  const roost = new THREE.Group(), beamY = 2.3, size = .16, wood = M.timber();
  const part = (g, x, y) => { const m = new THREE.Mesh(g, wood); m.position.set(x, y, 0); m.castShadow = m.receiveShadow = true; roost.add(m); };
  part(M.G.rbox(4.4, .22, .26, .03), 0, beamY); for (const x of [-1.9, 1.9]) part(M.G.rbox(.2, beamY - .11, .2, .03), x, (beamY - .11) / 2);
  ctx.scene.add(roost);
  const spots = Array.from({ length: 14 }, (_, i) => [-1.75 + 3.5 * i / 13, beamY + .11 + size * .6, 0]);
  const sw = swarm(ctx, { n: 220, seed: 5, size, path: [[-16, 8, -28], [-7, 5, -12], [-1.5, 3.2, -3]], circle: { c: [0, 2.4, 1.2], r: 2.0, y: [2.0, 4.0], turns: 1.3 }, spots,
    spread: 3, dur: { path: 2.2, circle: 2.8, land: 1.2, out: 3.5 } });
  // four single bats in a column for the close view, the last one with the bomb
  const one = batMesh(ctx, { n: 3, size: .3, name: 'bat_poses' }), oneB = batMesh(ctx, { n: 1, size: .3, bomb: true, name: 'bat_bomb_carrier' });
  one.put(0, 0, 2.38, 6.5, 1, .05, .75, 1, 0); one.put(1, 0, 1.78, 6.5, 1, -.06, -.5, 1, 2); one.put(2, 0, 1.2, 6.5, 1, 0, 0, 0, 1); oneB.put(0, 0, .58, 6.5, 1, 0, .1, 1, 0); one.commit(); oneB.commit();
  const TINT = { dawn: [.97, .93, .96], moon: [.72, .76, .95], grey: [.94, .95, .97] }, TS = [5.2, 5.2, 5.2, 5.2, 5.2, 5.2, 5.2, 0, 2.0, 5.2, 10.5];
  const views = [{ pos: [0, 1.45, 10], look: [0, 1.45, 6.5], fov: 40 }, { pos: [-9, 3.4, 12], look: [-3.5, 3.4, -4], fov: 44 }, { pos: [3.2, 2.6, 8.5], look: [0, 2.9, .8], fov: 46 },
    { pos: [.9, 2.65, 4.4], look: [0, 2.5, 0], fov: 34 }];
  const S = await showcase(ctx, roost, { state: 'dawn', box: new THREE.Box3(new THREE.Vector3(-3, 0, -2), new THREE.Vector3(3, 4.4, 3.2)), views,
    onView: (i, v) => { const c = TINT[v.state] || [1, 1, 1]; for (const m of [sw.bats, one, oneB]) m.tint(c); one.mesh.visible = oneB.mesh.visible = i === 7; sw.mesh.visible = roost.visible = i !== 7; } });
  return { ...S, update(t) { S.update(t); const i = Math.min(TS.length - 1, Math.floor(t + 1e-6)); sw.update(TS[i] + t - i); } };
}
