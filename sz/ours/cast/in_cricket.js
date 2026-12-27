// cast/in_cricket.js (Cons & Coins): CRICKET_KID, a boy off to street cricket [pack KID: child proportions, striped tee, shorts]. CASUAL.
// Sky-blue tee with plain orange side panels, navy shorts, a red cap worn back to front (the one strong trait), a wooden bat upright on the back under a cloth loop, a red thread
// bracelet (the cuff), worn white canvas shoes. Deep skin. Plain shirt: no team, no number, no lettering.
import { OUT, TONE, inTone, sideHair, tufts, blush, G_KID, mkHat, area, edge, wrap, clamp, LWH } from './in_kit.js';
const R = { b: '#3f9fdc', bd: '#14507c', o: '#f28a2a', n: '#27335c', nd: '#111a38', c: '#cf3a34', cl: '#ea6d62', cd: '#7a1518', w: '#d8a868', wd: '#7a4f22', h: '#1e181a', hl: '#54474d' }, PI = Math.PI;
// the pack's visor cap worn back to front: seams and button, the strap's opening over the forehead, the visor only from the side and from behind
function capBack(c, A, F, h) {
  const { P, R: r } = F, oo = F.o, Hd = A.Hd;
  c.save(); F.crown(); c.clip();
  for (const s of [-1.05, 0, 1.05]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; c.beginPath(); for (let i = 0; i <= 10; i++) { const q = F.S(.1 + .9 * i / 10, a); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.lineWidth = r * .03; c.strokeStyle = 'rgba(60,6,10,.5)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .34); c.fill(); c.restore();
  const [bx, by] = P(0, F.e1 + oo.r1 * oo.dome); c.beginPath(); c.ellipse(bx, by, r * .09, r * .045, F.ang, 0, 7); c.fillStyle = h.colD; c.fill(); c.lineWidth = Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis > .02) { c.save(); c.globalAlpha *= F.vis; const x = .4 * F.fx, y = oo.e0 - F.kk * .9, d = .24 * F.kx, a = P(x - d, y + .02), b = P(x + d, y + .02), t0 = P(x - d, y + .34), t1 = P(x + d, y + .34);
    c.beginPath(); c.moveTo(a[0], a[1]); c.bezierCurveTo(t0[0], t0[1], t1[0], t1[1], b[0], b[1]); c.closePath(); c.fillStyle = R.h; c.fill(); c.lineWidth = Hd.wOut * .8; c.strokeStyle = OUT; c.stroke(); c.restore(); }
  const rear = Hd.back > .6; if (!rear && Math.abs(Hd.fx) < .5) return;
  const vx = rear ? -.5 * F.fx : -Math.sign(Hd.fx) * .98, w = rear ? .62 : .42, y = oo.e0 - (rear ? F.kk * .9 : .02); c.beginPath();
  for (let i = 0; i <= 18; i++) { const th = PI + PI * i / 18, p = P(vx + w * Math.cos(th), y + .03 + .2 * Math.sin(th)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
  c.closePath(); c.fillStyle = h.colD; c.fill(); c.lineWidth = Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke();
}
function cricketCostume(B) {
  B.band(0, 1, R.b); for (const sg of [-1, 1]) { area(B, sg > 0 ? 1.2 : -1.95, sg > 0 ? 1.95 : -1.2, .24, 1.05, R.o); for (const p of [1.2, 1.95]) B.vline(sg * p, .24, 1, .008, R.bd); }   // side panels
  B.band(0, .25, R.n); B.vline(0, 0, .25, .011, R.nd); B.vline(PI, 0, .25, .01, R.nd); for (const sg of [-1, 1]) B.vline(sg * 1.57, 0, .24, .02, '#f4f1ea'); B.hline(.25, .011, OUT);   // shorts with a side stripe
  B.poly([[-.17, 1], [.17, 1], [0, .86]], TONE.deep.skin, OUT, .008); for (const sg of [-1, 1]) B.poly([[0, .845], [sg * .06, .85], [sg * .28, 1], [sg * .18, 1]], R.o, OUT, .006);       // V neck
  B.curve([[.1, .34], [.3, .37], [.48, .35]], .008, R.bd); B.curve([[-.5, .42], [-.3, .45], [-.12, .43]], .007, R.bd);
  // the bat upright on his back, blade down, under the cloth loop that runs round from the right shoulder to the left hip
  B.poly([[PI - .34, .1], [PI + .34, .1], [PI + .4, .62], [PI + .16, .72], [PI - .16, .72], [PI - .4, .62]], R.w, OUT, .012); B.vline(PI, .12, .68, .009, R.wd);
  B.poly([[PI - .13, .7], [PI + .13, .7], [PI + .16, .98], [PI - .16, .98]], R.c, OUT, .01); for (const v of [.77, .84, .91]) B.hline(v, .007, R.cd, PI - .13, PI + .13);
  const loop = p => p < .95 ? .95 - .63 * (p + .95) / 1.9 : .32 + .63 * ((p - .95) / (2 * PI - 1.9)) ** 1.4;   // down across the chest, under the left arm, up the back over the blade
  for (const [lw, col] of [[.036, OUT], [.021, '#e9dcc0']]) edge(B, -.95, 2 * PI - .95, loop, lw, col, 72);
}
const def = {
  name: 'cricket_kid', from: 'kid', casual: 1, base: R.b, hairCol: R.h, brow: R.h, browMin: 1, mouthY: -.5, stride: .6,
  hat: mkHat({ e0: .64, h: .2, r0: .95, r1: .88, dome: .55, col: R.c, colD: R.cd, colL: R.cl, tilt: .1, k: .17 }, capBack),
  hair: sideHair(R.h, R.hl, { y0: -.2, k: .17 }), hairTop(Hd) { tufts(Hd, R.h, R.hl, .12); },
  G: { ...G_KID }, bodyW: 1.06, top: .86, flare: 1.02, face(c) { blush(c, TONE.deep); },
  // from the side the blade stands out behind his back, edge on
  extra(Hd) { const g = Hd.back > .6 ? 0 : clamp((Math.abs(Hd.fx) - .6) * 5); if (g < .05) return; const d = -Math.sign(Hd.fx), x = d * (.2 * 1.06 / .26 * .84); Hd.frame(c => { const w = .19 * g, X = k => x + d * w * k, sh = pts => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(X(q[0]), q[1]) : c.moveTo(X(q[0]), q[1])); c.closePath(); };   // a slim slab: thin at the shoulders, the spine's swell low down, a long red grip
    for (const [pts, col] of [[[[.16, -.62], [.62, -.62], [.62, -1.3], [.16, -1.3]], R.c], [[[0, -1.24], [.72, -1.24], [1, -2.05], [.8, -2.45], [0, -2.45]], R.w]]) { sh(pts); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); sh(pts); c.fillStyle = col; c.fill(); }
    c.beginPath(); c.moveTo(x - d * .1, -1.95); c.lineTo(x + d * (w + .02), -1.95); c.lineWidth = .17; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .1; c.strokeStyle = '#e9dcc0'; c.stroke(); }); },
  costume: cricketCostume, boot: { col: '#f2eee4', sole: '#9b8f7a', lace: '#8a5a3a' },
  EX: { calm: { open: .82, browA: 1, smile: .65, mw: .16 }, smile: { open: .78, browA: 1, smile: 1, mw: .22 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 } },
};
export const CRICKET_KID = inTone(def, TONE.deep, '#c8372f', .05);
