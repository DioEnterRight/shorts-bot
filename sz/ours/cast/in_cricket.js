// cast/in_cricket.js (Cons & Coins): CRICKET_KID, a boy off to street cricket [pack KID: child proportions, striped tee, shorts]. CASUAL.
// Sky-blue tee with plain orange side panels, navy shorts with a white side stripe, a red cap worn back to front with his hair falling out of its strap opening (the one strong trait),
// a wooden bat with a red grip and a taped toe upright on his back under a cloth loop, a red thread bracelet (the cuff), dusty white canvas shoes. Deep skin, short black hair cut to the nape.
import { OUT, TONE, inTone, sideHair, blush, G_KID, mkHat, area, edge, wrap, clamp, LWH, poly } from './in_kit.js';
// Two forms of one boy, one costume: CRICKET_KID walks with the bat slung on his back; CRICKET_BATTER has it off his back, for the 3D bat in his hands (props/cricket_bat.js, how he
// swings it: props/cricket_bat_play.js). A film uses one of the two at a time, so he never has two bats. Extra face: EX.focus, the tip of the tongue out (E.tip).
const R = { b: '#3f9fdc', bd: '#14507c', o: '#f28a2a', n: '#27335c', nd: '#111a38', c: '#cf3a34', cl: '#ea6d62', cd: '#7a1518', w: '#e0bd86', wd: '#8a5c2a', t: '#efe6d0', h: '#1e181a', hl: '#5b4c55' }, PI = Math.PI;
// the pack's visor cap worn back to front: seams and button, over the forehead the half-moon opening with the strap under it and his hair falling out, the visor only from the side and from behind
function capBack(c, A, F, h) {
  const { P, R: r } = F, oo = F.o, Hd = A.Hd;
  c.save(); F.crown(); c.clip();
  for (const s of [-1.05, 0, 1.05]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; c.beginPath(); for (let i = 0; i <= 10; i++) { const q = F.S(.1 + .9 * i / 10, a); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.lineWidth = r * .03; c.strokeStyle = 'rgba(60,6,10,.5)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .34); c.fill(); c.restore();
  const [bx, by] = P(0, F.e1 + oo.r1 * oo.dome); c.beginPath(); c.ellipse(bx, by, r * .09, r * .045, F.ang, 0, 7); c.fillStyle = h.colD; c.fill(); c.lineWidth = Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis > .02) { c.save(); c.globalAlpha *= F.vis; const x = .4 * F.fx, y = oo.e0 - F.kk * .9, d = .34 * F.kx, Q = (u, v) => P(x + d * u, y + v), M = (u, v) => { const q = Q(u, v); c.moveTo(q[0], q[1]); }, Z = (...a) => { const q = [0, 2, 4].map(i => Q(a[i], a[i + 1])).flat(); c.bezierCurveTo(...q); };
    const moon = () => { c.beginPath(); M(-1, .15); Z(-1, .56, 1, .56, 1, .15); Z(.5, .09, -.5, .09, -1, .15); c.closePath(); };   // the strap opening
    c.lineJoin = 'round'; c.lineCap = 'round'; moon(); c.fillStyle = R.h; c.fill();   // full of hair: no skin in it, so that nothing in there makes a letter or a badge
    moon(); c.lineWidth = Hd.wOut * .8; c.strokeStyle = OUT; c.stroke(); for (const u of [-.55, 0, .55]) { const q = Q(u, .045 + .03 * u * u); c.beginPath(); c.arc(q[0], q[1], r * .022, 0, 7); c.fillStyle = h.colD; c.fill(); }   // the strap under it, with its holes
    // his hair bursts out of it: five pointed strands of different length that fall over the strap and just past the cap's edge, clear of his eyes
    const T = [[-.62, -.98, .06, .26], [-.3, -.6, -.06, .3], [.06, -.14, -.13, .32], [.4, .42, -.05, .3], [.68, .96, .04, .24]], strand = ([u, e, v, w]) => { c.beginPath(); M(u - w, .3); Z(u - w * .9, .1, e - w * .5, v + .12, e, v); Z(e + w * .3, v + .14, u + w * .9, .14, u + w, .3); c.closePath(); };
    for (const s of T) { strand(s); c.lineWidth = Hd.wOut * .9; c.strokeStyle = OUT; c.stroke(); } for (const s of T) { strand(s); c.fillStyle = R.h; c.fill(); }
    for (const [u, e, v] of T) { c.beginPath(); M(u, .36); Z(u, .2, e * .8 + u * .2, v + .24, e * .9 + u * .1, v + .12); c.lineWidth = r * .026; c.strokeStyle = R.hl; c.stroke(); }
    c.restore(); }
  const rear = Hd.back > .6; if (!rear && Math.abs(Hd.fx) < .5) return;
  const vx = rear ? -.5 * F.fx : -Math.sign(Hd.fx) * .98, w = rear ? .7 : .42, dd = rear ? .27 : .2, y = oo.e0 - (rear ? F.kk * .82 : .02), path = (k, dy) => { c.beginPath(); for (let i = 0; i <= 18; i++) { const th = PI + PI * i / 18, p = P(vx + w * k * Math.cos(th), y + .03 + dy + dd * k * Math.sin(th)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
  path(1, 0); c.closePath(); c.fillStyle = rear ? h.col : h.colD; c.fill(); c.lineWidth = Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke(); if (rear) { path(.84, 0); c.lineWidth = r * .022; c.setLineDash([r * .06, r * .04]); c.strokeStyle = h.colD; c.stroke(); c.setLineDash([]); }
}
// short hair: the pack's side hair under the cap, flat flicks at the temples; from behind a cut nape with two points, strands and the ears at both sides
const side = sideHair(R.h, R.hl, { y0: -.12, k: .15, nY: 2 });
function hair(Hd) { side(Hd); if (Hd.back < .02) return;
  Hd.frame(c => { c.globalAlpha = Hd.back; const x0 = -Hd.fx * .25; c.beginPath(); c.moveTo(-1.2, 1.2); c.lineTo(-1.2, .05); c.lineTo(-.95, .0); c.bezierCurveTo(-.9, -.3, -.74, -.52, -.5 + x0, -.58); c.quadraticCurveTo(-.2 + x0, -.6, x0, -.72); c.quadraticCurveTo(.2 + x0, -.6, .5 + x0, -.58); c.bezierCurveTo(.74, -.52, .9, -.3, .95, .0); c.lineTo(1.2, .05); c.lineTo(1.2, 1.2); c.closePath();
    c.fillStyle = R.h; c.fill(); c.strokeStyle = '#43363d'; c.lineWidth = .04; c.lineCap = 'round'; for (const [x, a, b, q] of [[-.7, .1, -.22, .06], [-.42, -.12, -.46, .04], [.0, -.3, -.6, 0], [.42, -.12, -.46, -.04], [.7, .1, -.22, -.06]]) { c.beginPath(); c.moveTo(x + x0 * .6, a); c.quadraticCurveTo(x + x0 * .6 - q, (a + b) / 2, x * .82 + x0 * .6, b); c.stroke(); }   // the crown's hair runs down to a point in the nape
    c.globalAlpha = 1; }); }
function ears(Hd) { const g = clamp((Hd.back - .3) * 1.6); if (g < .05) return; Hd.frame(c => { for (const sg of [-1, 1]) { const x = sg * (.93 + .1 * g) , k = clamp(1 + sg * Hd.fx * .8, .4, 1.2); c.beginPath(); c.ellipse(x, -.08, .13 * k, .18, sg * -.15, 0, 7); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = TONE.deep.skin; c.fill(); } }); }
function flicks(Hd) { for (const sg of [-1, 1]) { if (Hd.back > .5 || sg * Hd.fx > .45) continue; Hd.frame(c => { const x = sg * (.95 - .03 * Math.abs(Hd.fx)), P = [[x - sg * .06, .56], [x + sg * .08, .46], [x + sg * .14, .3], [x + sg * .05, .31], [x + sg * .08, .14], [x - sg * .04, .22]]; poly(c, P); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd) * .9; c.strokeStyle = OUT; c.stroke(); c.fillStyle = R.h; c.fill(); }); } }
const wiped = (B, ph, v, k = 1) => { for (const [d, e, l] of [[-.09, .012, .05], [.02, .02, .06], [.13, .008, .045]]) B.curve([[ph + d * k, v + e + l * .5], [ph + d * k + .05, v + e], [ph + d * k + .07, v + e - l * .5]], .013, '#a88a62'); };   // three fingers of street dust
const cricketCostume = slung => B => {
  B.band(0, 1, R.b); for (const sg of [-1, 1]) { area(B, sg > 0 ? 1.2 : -1.95, sg > 0 ? 1.95 : -1.2, .24, 1.05, R.o); for (const p of [1.2, 1.95]) B.vline(sg * p, .24, 1, .008, R.bd); }   // side panels
  B.band(0, .25, R.n); B.vline(0, 0, .25, .011, R.nd); B.vline(PI, 0, .25, .01, R.nd); for (const sg of [-1, 1]) B.vline(sg * 1.57, 0, .24, .02, '#f4f1ea'); B.hline(.25, .011, OUT);   // shorts with a side stripe
  wiped(B, -.72, .12); wiped(B, PI + .75, .12, -1);   // where he wipes his hands
  B.poly([[-.17, 1], [.17, 1], [0, .86]], TONE.deep.skin, OUT, .008); for (const sg of [-1, 1]) B.poly([[0, .845], [sg * .06, .85], [sg * .28, 1], [sg * .18, 1]], R.o, OUT, .006);       // V neck
  B.curve([[.62, .3], [.8, .34], [1.05, .33]], .009, R.bd); B.curve([[-1.08, .45], [-.9, .47], [-.7, .42]], .008, R.bd);
  if (!slung) { B.curve([[PI - .4, .4], [PI - .1, .44], [PI + .2, .41]], .008, R.bd); return; }
  // the bat upright on his back, blade down, under the cloth loop that runs round from the right shoulder to the left hip
  B.poly([[PI - .34, .1], [PI + .34, .1], [PI + .4, .62], [PI + .16, .72], [PI - .16, .72], [PI - .4, .62]], R.w, OUT, .012); B.vline(PI, .2, .68, .009, R.wd);
  B.poly([[PI - .34, .1], [PI + .34, .1], [PI + .355, .22], [PI - .355, .2]], R.t, OUT, .009); B.curve([[PI - .33, .15], [PI, .155], [PI + .33, .165]], .006, '#a99a7c');   // the taped toe
  B.poly([[PI - .13, .7], [PI + .13, .7], [PI + .16, .98], [PI - .16, .98]], R.c, OUT, .01); for (const v of [.77, .84, .91]) B.hline(v, .007, R.cd, PI - .13, PI + .13);
  const loop = p => p < .95 ? .95 - .63 * (p + .95) / 1.9 : .32 + .63 * ((p - .95) / (2 * PI - 1.9)) ** 1.4;   // down across the chest, under the left arm, up the back over the blade
  for (const [lw, col] of [[.036, OUT], [.021, '#e9dcc0']]) edge(B, -.95, 2 * PI - .95, loop, lw, col, 72);
};
// from the side the blade stands out behind his back, edge on: a slim slab, thin at the shoulders, the spine's swell low down, a long red grip, the taped toe
function slungSide(Hd) { const g = Hd.back > .6 ? 0 : clamp((Math.abs(Hd.fx) - .6) * 5); if (g < .05) return; const d = -Math.sign(Hd.fx), x = d * (.2 * 1.06 / .26 * .84); Hd.frame(c => { const w = .19 * g, X = k => x + d * w * k, sh = pts => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(X(q[0]), q[1]) : c.moveTo(X(q[0]), q[1])); c.closePath(); };
  for (const [pts, col] of [[[[.16, -.62], [.62, -.62], [.62, -1.3], [.16, -1.3]], R.c], [[[0, -1.24], [.72, -1.24], [1, -2.05], [.8, -2.45], [0, -2.45]], R.w]]) { sh(pts); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); sh(pts); c.fillStyle = col; c.fill(); }
  sh([[0, -2.24], [.9, -2.24], [.8, -2.45], [0, -2.45]]); c.fillStyle = R.t; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.moveTo(x - d * .1, -1.95); c.lineTo(x + d * (w + .02), -1.95); c.lineWidth = .17; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .1; c.strokeStyle = '#e9dcc0'; c.stroke(); }); }
const def = {
  name: 'cricket_kid', from: 'kid', casual: 1, amp: .6, base: R.b, hairCol: null, brow: R.h, browMin: 1, mouthY: -.5, stride: .6,
  hat: mkHat({ e0: .67, h: .2, r0: .94, r1: .88, dome: .55, col: R.c, colD: R.cd, colL: R.cl, tilt: .06, k: .17 }, capBack),
  hair, hairBack: ears, hairTop: flicks,
  G: { ...G_KID }, bodyW: 1.06, top: .86, flare: 1.02,
  face(c, E, o) { blush(c, TONE.deep); const my = -.5, mx = E.mouthX * .09;
    if (o > .3 && E.teeth > .5 && E.teeth < 1.5) { c.fillStyle = '#4a1826'; c.fillRect(mx + .035, my - .07, .075, .1); }   // a milk tooth is missing
    if (E.tip) { const x = mx + E.mw * .55, y = my - .035; c.beginPath(); c.moveTo(x - .055, y + .02); c.bezierCurveTo(x - .06, y - .11, x + .07, y - .11, x + .06, y + .035); c.closePath(); c.fillStyle = '#e2707c'; c.fill(); c.lineWidth = .036; c.strokeStyle = OUT; c.stroke(); } },
  extra: slungSide, costume: cricketCostume(true), boot: { col: '#eadfc8', sole: '#a98a5e', lace: '#8a5a3a' },
  EX: { calm: { open: .82, browA: 1, smile: .65, mw: .16 }, smile: { open: .78, browA: 1, smile: 1, mw: .22 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 }, focus: { open: .74, browA: 1, browTilt: .5, browY: -.03, smile: .35, mw: .14, tip: 1 } },
};
const dressed = d => inTone(d, TONE.deep, '#c8372f', .05);
export const CRICKET_KID = dressed(def);
export const CRICKET_BATTER = dressed({ ...def, name: 'cricket_batter', extra: undefined, costume: cricketCostume(false) });
