// cast/in_rider.js (Cons & Coins): RIDER, a young man who delivers parcels on a two-wheeler [pack DRIVER_GREEN: headwear, outdoor jacket]. CASUAL.
// A big square insulated bag on his back (the one strong trait), a graphite helmet with the visor pushed up, a plain bright blue windcheater with one reflective stripe and a
// front zip, two bag straps, dark jeans, dark shoes; light stubble. The bag is solid: a soft bluish patch on it is the shadow of his own arm in the sun. Wheat skin. No brand, no lettering, no company's colours.
import { OUT, SILV, TONE, inTone, blush, stubble, nape, ribs, lerp } from './in_kit.js';
const C = { j: '#2596d1', jl: '#6cc6ee', jd: '#0f5478', r: '#e9eef2', rd: '#9aa8b4', k: '#54515f', kl: '#6e6b7a', kd: '#3a3844', q: '#2c3854', qd: '#161e33', h: '#3a4256', hl: '#6d7892', hd: '#1f2431', v: 'rgba(150,206,238,.9)', hair: '#221a1c' };
const HP = Math.PI / 2, PI = Math.PI;
// a point of the body's own space: lat = towards his left, dep = towards his front (both in body half-widths), v up the torso
const at = (B, lat, dep, v) => [B.bx(v) + B.W * (lat * B.X(HP) + dep * B.X(0)), v * B.L + B.W * (lat * B.Yb(HP) + dep * B.Yb(0)) * .9];
// shapes in painter order; under = they go behind everything already drawn on the card, so they are painted last first
function paint(c, ops, under) {
  c.save(); if (under) c.globalCompositeOperation = 'destination-over'; c.lineJoin = 'round'; c.lineCap = 'round';
  for (const o of under ? ops.slice().reverse() : ops) { c.beginPath(); o.p.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); if (o.open !== true) c.closePath(); if (o.f) { c.fillStyle = o.f; c.fill(); } else { c.lineWidth = o.w; c.strokeStyle = o.s || OUT; c.stroke(); } }
  c.restore();
}
// the insulated box: a real box behind the back, so it turns with him; only the faces that look at the camera are drawn
function bag(B) {
  const L = 1.22, F = -.82, R = -2.05, lo = .2, hi = 1.04, P = (x, z, v) => at(B, x, z, v), ops = [];
  const area = p => p.reduce((s, q, i) => s + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0);
  const face = (q, fill, deco) => { const p = q.map(a => P(...a)); if (area(p) <= 1e-5) return; ops.push({ p, f: fill }); if (deco) deco((u, w) => { const m = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; return m(m(p[0], p[1], u), m(p[3], p[2], u), w); }); ops.push({ p, w: B.wOut * 1.05 }); };
  const line = (Q, a, b, w, s) => ops.push({ p: [Q(...a), Q(...b)], w, s, open: true });
  const lid = Q => { line(Q, [0, .74], [1, .74], .016, OUT); line(Q, [.03, .7], [.97, .7], .006, C.kl); line(Q, [0, .2], [1, .2], .02, C.r); line(Q, [0, .2], [1, .2], .006, C.rd); };   // lid seam with a zip, a reflective strip low down
  face([[L, R, lo], [-L, R, lo], [-L, R, hi], [L, R, hi]], C.k, Q => { lid(Q); line(Q, [.36, .86], [.64, .86], .028, OUT); const box = [[.14, .28], [.86, .28], [.86, .62], [.14, .62]]; ops.push({ p: box.map(a => Q(...a)), f: C.kl }, { p: box.map(a => Q(...a)), w: .012 }); line(Q, [.2, .54], [.8, .54], .012, OUT); for (const u of [.24, .76]) line(Q, [u, .77], [u, .66], .034, C.kd); });
  face([[L, F, lo], [L, R, lo], [L, R, hi], [L, F, hi]], C.kl, Q => { lid(Q); for (let i = 1; i < 5; i++) line(Q, [.12 + i * .15, .24], [.12 + i * .15, .5], .006, C.kd); line(Q, [.14, .52], [.86, .52], .014, OUT); });
  face([[-L, R, lo], [-L, F, lo], [-L, F, hi], [-L, R, hi]], C.kd, Q => { lid(Q); line(Q, [.14, .52], [.86, .52], .014, OUT); });
  face([[-L, F, lo], [L, F, lo], [L, F, hi], [-L, F, hi]], C.kd);
  face([[-L, F, hi], [L, F, hi], [L, R, hi], [-L, R, hi]], C.kl);
  return ops;
}
let seen = null;   // the body painter of this draw, for what lies in front of the head's layer (seen from behind)
function riderCostume(B) {
  const c = B.c, behind = B.K(PI) > .3;   // (from the side the box stays behind the body, also while the walk twists it)
  B.band(0, 1, C.j); B.band(0, .22, C.q); B.vline(0, 0, .22, .011, C.qd); B.vline(PI, 0, .22, .01, C.qd);                          // jacket over jeans
  for (const sg of [-1, 1]) B.curve([[sg * .45, .2], [sg * .7, .13], [sg * .95, .125]], .008, '#d9b469');
  B.band(.22, .29, C.jd); ribs(B, -3.1, 3.1, .22, .29, .1, .006, C.j); B.hline(.22, .012, OUT);                                     // elastic hem
  B.band(.5, .615, C.r); B.hline(.5, .012, OUT); B.hline(.615, .012, OUT); B.hline(.555, .012, C.rd);                              // the one reflective stripe
  B.vline(0, .29, .9, .02, OUT); B.vline(0, .29, .9, .008, SILV); B.spot(0, .72, q => { q.fillStyle = SILV; q.fillRect(-.011, -.04, .022, .04); q.lineWidth = .006; q.strokeStyle = OUT; q.strokeRect(-.011, -.04, .022, .04); });
  for (const sg of [-1, 1]) B.curve([[sg * .95, .34], [sg * .7, .42]], .012, C.jd);                                                  // slant pockets
  for (const sg of [-1, 1]) { B.vline(sg * .74, .34, 1, .085, OUT); B.vline(sg * .74, .345, 1, .06, C.k); B.spot(sg * .74, .72, q => { q.fillStyle = C.kd; q.fillRect(-.035, -.018, .07, .036); q.fillStyle = SILV; q.fillRect(-.014, -.008, .028, .016); }); }   // bag straps
  B.band(.9, 1, C.jd); B.hline(.9, .012, OUT); for (const sg of [-1, 1]) B.poly([[0, .86], [sg * .3, .91], [sg * .36, 1], [sg * .1, 1]], C.jl, OUT, .008);   // collar
  seen = { m: c.getTransform(), B, behind };
  if (!behind) { c.restore(); paint(c, bag(B), true); c.save(); B.egg(); c.clip(); }
}
// the helmet, in head units (y to the crown): a shell with a face opening that slides with the turn, the visor pushed up on the brow, a strap under the chin
function helmet(Hd) {
  const fx = Hd.fx, rear = Hd.back > .5, ox = fx * .62, ow = .9 * (1 - .22 * Math.abs(fx)), lw = Hd.wOut * 2.2 / Hd.R;
  Hd.frame(c => {
    const shell = () => { c.moveTo(-1.17, -.46); c.bezierCurveTo(-1.45, .68, -.82, 1.34, 0, 1.34); c.bezierCurveTo(.82, 1.34, 1.45, .68, 1.17, -.46); c.quadraticCurveTo(1.0, -.74, .62, -.68); c.quadraticCurveTo(0, -.6, -.62, -.68); c.quadraticCurveTo(-1.0, -.74, -1.17, -.46); c.closePath(); };
    // (a rim thinner than a finger would read as hair, so the opening then runs out over the shell's edge)
    const open = () => { const L = ox - ow, R = ox + ow; c.moveTo(L < -.9 ? -2 : L, -1.5); if (L < -.9) c.lineTo(-2, .5); else { c.lineTo(L, .08); c.bezierCurveTo(L, .4, ox - ow * .55, .5, ox, .5); } if (R > .9) { c.lineTo(2, .5); c.lineTo(2, -1.5); } else { c.bezierCurveTo(ox + ow * .55, .5, R, .4, R, .08); c.lineTo(R, -1.5); } c.closePath(); };
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); shell(); c.save(); if (!rear) { c.beginPath(); c.rect(-4, -4, 8, 8); open(); c.clip('evenodd'); }
    c.beginPath(); shell(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.h; c.fill(); c.save(); c.clip();
    const g = c.createLinearGradient(-1.2, 1, 1.2, -.4); g.addColorStop(0, 'rgba(255,246,226,.16)'); g.addColorStop(.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,8,30,.35)'); c.fillStyle = g; c.fillRect(-2, -2, 4, 4);
    c.beginPath(); c.moveTo(-.98, .5); c.quadraticCurveTo(-.82, 1.04, -.3, 1.17); c.lineWidth = .09; c.strokeStyle = 'rgba(255,255,255,.55)'; c.stroke();
    if (rear) { c.beginPath(); c.moveTo(-1.3, -.16); c.quadraticCurveTo(0, -.34, 1.3, -.16); c.lineWidth = .13; c.strokeStyle = C.r; c.stroke(); c.beginPath(); c.moveTo(0, 1.34); c.lineTo(0, .42); c.lineWidth = .07; c.strokeStyle = C.hl; c.stroke(); }
    c.restore(); c.restore();
    if (rear) return;
    c.save(); c.beginPath(); shell(); c.clip(); c.beginPath(); open(); c.lineWidth = lw * 1.1; c.strokeStyle = OUT; c.stroke(); c.restore();
    for (const sg of [-1, 1]) { const x0 = ox + sg * ow * .96; if (Math.abs(x0) > .92) continue; c.beginPath(); c.moveTo(x0, -.46); c.quadraticCurveTo(ox * .6 + sg * ow * .7, -.84, ox * .6, -.87); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .04; c.strokeStyle = C.h; c.stroke(); }   // a strap ends at the chin: one that ran past it read as a headset
    const vx = fx * .7, vw = 1.04 * (1 - .3 * Math.abs(fx)), visor = () => { c.beginPath(); c.moveTo(vx - vw, .5); c.bezierCurveTo(vx - vw * .9, .98, vx - vw * .45, 1.14, vx, 1.14); c.bezierCurveTo(vx + vw * .45, 1.14, vx + vw * .9, .98, vx + vw, .5); c.bezierCurveTo(vx + vw * .5, .72, vx - vw * .5, .72, vx - vw, .5); c.closePath(); };
    visor(); c.lineWidth = lw * 1.1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.v; c.fill(); c.beginPath(); c.moveTo(vx - vw * .62, .76); c.quadraticCurveTo(vx - vw * .4, .98, vx - vw * .06, 1.02); c.lineWidth = .08; c.strokeStyle = '#ffffff'; c.stroke();
    for (const sg of [-1, 1]) { if (Math.abs(vx + sg * vw) > 1.3) continue; c.beginPath(); c.arc(vx + sg * vw, .5, .11, 0, 7); c.fillStyle = C.hl; c.fill(); c.lineWidth = lw * .6; c.strokeStyle = OUT; c.stroke(); }
  });
}
const def = {
  name: 'rider', from: 'driver_green', casual: 1, base: C.j, hairCol: C.hair, brow: C.hair, browMin: 1, mouthY: -.56, legCol: '#2c3854', capShade: .46,
  hair(Hd) { Hd.side(-1, -.2, .6, .16, C.hair); Hd.side(1, -.2, .6, .16, C.hair); nape(Hd, C.hair, -.5); },
  hairTop(Hd) { helmet(Hd); },
  extra(Hd) { if (!seen || !seen.behind) return; const c = Hd.c; c.save(); c.setTransform(seen.m); paint(c, bag(seen.B), false); c.restore(); },
  G: { BW: .19, TL: .62, th: .36, sh: .36, ua: .31, fa: .3, shW: .14, shDrop: .15, hipW: .075, foot: .088, handL: .13, handW: .09, cuffL: .065 }, bodyW: 1.3, top: .86, flare: 1.02, sp: 1.0,
  face(c) { stubble(c); blush(c, TONE.wheat, -.34); },
  costume: riderCostume, boot: { col: '#3a3540', sole: '#15131a', lace: '#8d93a0' },
  EX: { calm: { open: .72, browA: 1, smile: .55, mw: .15 }, smile: { open: .65, browA: 1, smile: 1, mw: .2 } },
};
export const RIDER = inTone(def, TONE.wheat, C.jd, .18);
