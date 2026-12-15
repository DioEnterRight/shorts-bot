// cast/in_cricket.js (Cons & Coins): CRICKET_KID, a boy off to street cricket [pack KID: child proportions, striped tee, shorts]. CASUAL.
// Sky-blue tee with plain orange side panels, navy shorts, a red cap worn back to front (the one strong trait), a bat carried on the back in a cloth loop, a red thread
// bracelet (the cuff), worn white canvas shoes. Deep skin. Plain shirt: no team, no number, no lettering.
import { OUT, TONE, inTone, sideHair, tufts, blush, G_KID, mkHat, area, wrap, LWH } from './in_kit.js';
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
  const p0 = PI - .5, p1 = PI + .42;   // the bat across his back: blade down, handle over the right shoulder
  B.poly([[p0 - .34, .13], [p0 + .24, .07], [p1 + .0, .64], [p1 - .5, .69]], R.w, OUT, .012); B.curve([[p0, .1], [p0 + .25, .36], [p1 - .22, .66]], .008, R.wd);
  B.poly([[p1 - .31, .68], [p1 - .15, .665], [p1 + .12, 1], [p1 - .04, 1]], '#2a2a30', OUT, .009); for (const v of [.74, .82, .9]) B.curve([[p1 - .27 + (v - .68) * .85, v], [p1 - .11 + (v - .68) * .85, v - .015]], .007, '#8b8b95');
  const loop = [[-.95, .95], [-.3, .7], [.35, .45], [.95, .3]]; B.curve(loop, .034, OUT); B.curve(loop, .02, '#e9dcc0');                        // its cloth loop across the chest
}
const def = {
  name: 'cricket_kid', from: 'kid', casual: 1, base: R.b, hairCol: R.h, brow: R.h, browMin: 1, mouthY: -.5, stride: .6,
  hat: mkHat({ e0: .56, h: .22, r0: 1.0, r1: .9, dome: .55, col: R.c, colD: R.cd, colL: R.cl, tilt: .1, k: .17 }, capBack),
  hairBack(Hd) { if (Hd.back > .4 || Hd.fx > .3) return; Hd.frame(c => { c.save(); c.translate(-.72 + Hd.fx * .5, -1.06); c.rotate(.5); c.beginPath(); c.roundRect(-.085, -.05, .17, .82, .07); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = '#2f2f37'; c.fill();
    c.strokeStyle = '#8b8b95'; c.lineWidth = .035; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-.08, .08 + i * .12); c.lineTo(.08, .03 + i * .12); c.stroke(); } c.restore(); }); },   // the bat's handle over the right shoulder
  hair: sideHair(R.h, R.hl, { y0: -.2, k: .17 }), hairTop(Hd) { tufts(Hd, R.h, R.hl, .12); },
  G: { ...G_KID }, bodyW: 1.06, top: .86, flare: 1.02, face(c) { blush(c, TONE.deep); },
  costume: cricketCostume, boot: { col: '#f2eee4', sole: '#9b8f7a', lace: '#8a5a3a' },
  EX: { calm: { open: .82, browA: 1, smile: .65, mw: .16 }, smile: { open: .78, browA: 1, smile: 1, mw: .22 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 } },
};
export const CRICKET_KID = inTone(def, TONE.deep, '#c8372f', .05);
