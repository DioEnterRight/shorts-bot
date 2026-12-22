// cast/in_farmer.js (Cons & Coins): FARMER, a farmer in the sun [pack FARMER_SWEATER: broad hat, work clothes].
// Wide woven bamboo field hat (the one strong trait), white cotton vest, cream dhoti with a green border and front pleats, a red check gamcha tied at the waist, tan
// slip-on shoes, short black hair, stubble. Deep skin, bare arms.
import { OUT, TAU, TONE, inTone, slipOns, sideHair, stubble, mkHat, hatFrame, G_SLIM, ribs, area, edge, checks, lerp } from './in_kit.js';
const F_ = { v: '#f6f3ea', vd: '#aaa494', d: '#eadfc3', dd: '#8d7d58', n: '#2f7d4a', r: '#c4352f', rd: '#7c1a18', s: '#dcb566', sl: '#efd493', sd: '#9a7634', w: 'rgba(110,74,20,.6)', h: '#1d181a', hl: '#4f454a' };
function farmerCostume(B) {
  const sk = TONE.deep.skin;
  B.band(0, 1, F_.v); ribs(B, -3.1, 3.1, .5, .84, .08, .003, 'rgba(110,104,90,.35)');
  const neck = p => .8 + .18 * Math.min(1, (p / .5) ** 2);
  area(B, -.5, .5, neck, 1.05, sk); edge(B, -.5, .5, neck, .014, OUT);
  for (const s of [-1, 1]) { const hole = p => .72 + .26 * Math.min(1, ((p - s * 1.57) / .55) ** 2); area(B, s * 1.57 - .55, s * 1.57 + .55, hole, 1.05, sk); edge(B, s * 1.57 - .55, s * 1.57 + .55, hole, .014, OUT); }
  // dhoti
  B.band(0, .42, F_.d); B.hline(.42, .012, OUT);
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) B.curve([[s * (.3 + i * .3), .41], [s * (.42 + i * .33), .27], [s * (.5 + i * .34), .11]], .0085, F_.dd);
  B.band(.045, .085, F_.n); B.hline(.045, .007, OUT); B.hline(.085, .007, OUT);
  B.poly([[-.11, .42], [.11, .42], [.28, .03], [-.28, .03]], '#f6eed8', OUT, .01); for (const x of [-.5, 0, .5]) B.curve([[x * .11, .41], [x * .2, .2], [x * .28, .035]], .008, F_.dd);
  for (const s of [-1, 1]) B.curve([[s * .09, .42], [s * .16, .2], [s * .235, .035]], .018, F_.n);
  // the gamcha round the waist, its knot and one end at his left hip
  B.band(.39, .47, F_.r); B.hline(.39, .009, OUT); B.hline(.47, .009, OUT); checks(B, -3.14, 3.14, .39, .47, 30, 3, 'rgba(255,240,220,.8)', .008);
  area(B, .5, .94, .17, .4, F_.r); checks(B, .5, .94, .17, .4, 4, 4, 'rgba(255,240,220,.8)', .008); for (const p of [.5, .94]) B.vline(p, .17, .4, .011, OUT); B.hline(.17, .011, OUT, .5, .94);
  B.spot(.72, .42, c => { c.beginPath(); c.ellipse(0, 0, .045, .032, -.4, 0, TAU); c.fillStyle = F_.r; c.fill(); c.lineWidth = .01; c.strokeStyle = OUT; c.stroke(); });
}
// the bamboo hat: spokes and rings woven over the wide brim, then the cone over them with its own weave
const BRIM = 1.62;
const weave = (c, A) => { const { C, R, ang, k, mj } = A, F = hatFrame(A, def.hat, c), e0 = F.o.e0, [x, y] = C(e0), el = f => { c.beginPath(); c.ellipse(x, y, R * BRIM * f, R * BRIM * f * k, ang, 0, TAU); };
  const up = [-mj[1], mj[0]], P = (a, f) => [x + (mj[0] * Math.cos(a) + up[0] * Math.sin(a) * k) * R * BRIM * f, y + (mj[1] * Math.cos(a) + up[1] * Math.sin(a) * k) * R * BRIM * f];
  c.save(); el(.99); c.clip(); c.strokeStyle = F_.w; c.lineWidth = R * .028; c.lineCap = 'round';
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU + F.al; c.beginPath(); c.moveTo(...P(a, .45)); c.lineTo(...P(a + .12, 1)); c.moveTo(...P(a, .45)); c.lineTo(...P(a - .12, 1)); c.stroke(); }
  for (const f of [.7, .86]) { el(f); c.stroke(); } c.restore();
  el(.96); c.lineWidth = R * .045; c.strokeStyle = F_.sd; c.stroke();
  F.crown(); c.lineWidth = F.lw; c.strokeStyle = OUT; c.stroke(); F.crown(); c.fillStyle = F_.s; c.fill();
  c.save(); F.crown(); c.clip(); c.strokeStyle = F_.w; c.lineWidth = R * .028;
  for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + F.al; if (Math.cos(a) < .02) continue; for (const d of [-.35, .35]) { c.beginPath(); c.moveTo(...F.S(0, a)); c.lineTo(...F.S(.5, a + d)); c.lineTo(...F.S(1, a)); c.stroke(); } }
  for (const u of [.18, .5]) { F.arc(lerp(e0, F.e1, u), 1); c.stroke(); }
  F.crown(); c.fillStyle = F.shade(e0 + F.o.h * .5, 1.2, .3); c.fill(); F.arc(e0 + .05, 1.02); c.lineWidth = R * .09; c.strokeStyle = F_.sd; c.stroke(); c.restore();
  const [tx, ty] = F.P(0, F.e1 + F.o.r1 * F.o.dome); c.beginPath(); c.arc(tx, ty, R * .07, 0, TAU); c.fillStyle = F_.sd; c.fill(); c.lineWidth = R * .035; c.strokeStyle = OUT; c.stroke(); };
const def = {
  name: 'farmer', from: 'farmer_sweater', base: F_.v, hairCol: null, brow: F_.h, browMin: 1, mouthY: -.56, legCol: '#583522', armCol: '#6a4028', stride: .74, sp: 1.0,
  hat: mkHat({ e0: .68, h: .5, r0: .94, r1: .3, dome: .6, brim: BRIM, brimLine: F_.sd, col: F_.s, colD: F_.sd, colL: F_.sl, tilt: .06, k: .19 }, weave),
  hair: sideHair(F_.h, null, { y0: -.3, k: .15, nY: -.58 }), face: stubble,
  G: { ...G_SLIM, TL: .62, th: .34, sh: .34 }, bodyW: 1.2, top: .86, flare: 1.02,
  costume: farmerCostume, boot: slipOns('#b5793a', '#4a2a12'),
  EX: { calm: { open: .62, browA: 1, smile: .4, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .2 } },
};
export const FARMER = inTone(def, TONE.deep, TONE.deep.hand, .05);
