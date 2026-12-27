// cast/costumes_ep.js: the cast of the episode "train-robbery". Same rig, outline and construction as the pack cast; each def is a copy of the closest pack def (named in brackets)
// with a new costume. The gang: one look for the whole crew (dark work boiler suits with a zip, collar and patch pockets, each in its own shade, as the gang dressed like
// railway workers that night), keeping each source character's head, headwear and face so they stay tellable apart. CONSTABLE: a 1960s British constable [GUARD].
// Exports: GANG (array of 6 defs), CONSTABLE.
import { GUARD } from './costumes.js';
import { WORKER_BIG, WORKER_SMALL, DRIVER_STACHE, GENT_FLATCAP, DRIVER_GREEN, CYCLIST } from './costumes_civil.js';

const OUT = 'rgba(20,18,26,.85)';
const suit = (col, colD, colL) => function costume(B) {
  const c = B.c;
  B.band(0, 1, col); B.hline(.22, .03, colD); B.hline(.24, .006, OUT);                                                       // suit + belt
  B.vline(0, .25, .97, .012, colD); B.vline(0, .25, .97, .004, '#b9bcc2');                                                   // zip
  for (const sg of [-1, 1]) B.poly([[sg * .05, .86], [sg * .4, .95], [sg * .55, 1], [sg * .14, 1]], colL, OUT, .006);       // collar
  for (const sg of [-1, 1]) { B.poly([[sg * .3, .58], [sg * .62, .58], [sg * .62, .74], [sg * .3, .74]], colD, OUT, .006); B.hline(.7, .006, colL, sg * .3, sg * .62); }   // chest pockets
  for (const sg of [-1, 1]) B.poly([[sg * .7, .3], [sg * 1.1, .3], [sg * 1.1, .46], [sg * .7, .46]], colD, OUT, .006);      // hip pockets
  B.vline(Math.PI, .05, .9, .008, 'rgba(0,0,0,.35)');
  for (const v of [.05, .12]) B.hline(v, .006, colD);                                                                         // turn-ups
};
const SHADES = [['#2d3a52', '#1d2638', '#4a5b78'], ['#3a3f47', '#25292f', '#5a616c'], ['#2b4048', '#1b2a30', '#486570'], ['#41392f', '#2a241d', '#625645'],
  ['#263046', '#171e2e', '#3f4c69'], ['#3b4436', '#262c22', '#5a6650']];
export const GANG = [WORKER_BIG, DRIVER_STACHE, GENT_FLATCAP, WORKER_SMALL, DRIVER_GREEN, CYCLIST].map((d, i) => {
  const [a, b, l] = SHADES[i];
  return { ...d, name: 'gang_' + d.name, base: a, costume: suit(a, b, l), glove: { col: '#2a2420', cuff: '#1b1714', flare: .3 }, boot: { col: '#17161a', sole: '#0b0a0e', lace: null } };
});

// CONSTABLE [GUARD]: tall dark-navy custodian helmet with a silver badge, navy tunic with silver buttons and a black belt, navy trousers, black gloves and boots.
const NAVY = '#1c2740', NAVYD = '#111829', SILVER = '#d9dde3';
function helmetDeco(c, A) {
  const { R, ang, Hd } = A; const k = A.k ?? 1; if (k < .02) return;
  const [x, y] = Hd.P(0, .95 + .2);
  c.save(); c.translate(x, y); c.rotate(ang || 0); c.beginPath();
  for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI * 2, r = (i % 2 ? .62 : 1) * R * .2; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  c.closePath(); c.fillStyle = SILVER; c.fill(); c.lineWidth = Hd.wOut * .55; c.strokeStyle = OUT; c.stroke(); c.restore();
}
export const CONSTABLE = {
  ...GUARD, name: 'constable', base: NAVY,
  hat: { ...GUARD.hat, e0: .66, h: 1.0, r0: .92, r1: .6, col: NAVY, colD: NAVYD, colL: '#33456b', tilt: .02, k: .25, deco: helmetDeco },
  costume(B) {
    B.band(0, 1, NAVY); B.hline(.3, .035, '#0d0d12'); B.vline(0, .32, .97, .006, NAVYD);
    for (const v of [.4, .52, .64, .76, .88]) B.spot(0, v, c => { c.beginPath(); c.arc(0, 0, .022, 0, Math.PI * 2); c.fillStyle = SILVER; c.fill(); c.lineWidth = .005; c.strokeStyle = OUT; c.stroke(); });
    for (const sg of [-1, 1]) B.poly([[sg * .3, .6], [sg * .6, .6], [sg * .6, .72], [sg * .3, .72]], NAVYD, OUT, .006);
    B.poly([[-.12, .92], [.12, .92], [.16, 1], [-.16, 1]], NAVYD, OUT, .006);
  },
  glove: { col: '#141418', cuff: '#0b0b0e', flare: .35 }, boot: { col: '#111114', sole: '#060608', lace: null },
};
