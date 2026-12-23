// cast/in_police.js (Cons & Coins): POLICE, a police officer in khaki [pack COMMANDER / CAPTAIN: peaked cap, buttoned coat, belt].
// Khaki shirt with two flap pockets, plain shoulder boards with a red and blue ribbon, navy whistle cord (the one strong trait), blank name plate, brown belt with a brass
// buckle, khaki trousers, brown boots; khaki peaked cap with a plain round cockade (no state emblem, no force insignia, no lettering); neat black moustache. Brown skin.
import { OUT, BRASS, BRASSD, SILV, TONE, inTone, hatFrame, tache, G_TALL, peakHat, cockade, belt, button, area, edge, patchPocket, lerp } from './in_kit.js';
const P = { k: '#bf8f42', kl: '#dcb76a', kd: '#5f3f16', t: '#8a642b', td: '#4a3210', navy: '#2b459c', h: '#1e191c', hl: '#4c4248' };
function policeCostume(B) {
  B.band(0, 1, P.k); for (const sg of [-1, 1]) edge(B, sg * 1.2, sg * 2.2, p => .5 + .05 * Math.cos((p - sg * 1.7) * 3), .008, P.kd);   // plain cloth, one fold at each side above the belt
  B.band(0, .33, P.t); B.band(.3, .335, P.td); B.vline(0, .02, .3, .011, P.td); B.vline(Math.PI, .02, .3, .011, P.td);      // trousers: a darker solid khaki, the belt's shade on them, one seam in front and behind
  for (const sg of [-1, 1]) B.poly([[sg * .62, .3], [sg * .98, .24], [sg * 1.0, .26], [sg * .64, .32]], null, P.td, .009);              // trouser pockets
  B.vline(.03, .4, .92, .01, P.kd); for (const v of [.48, .58, .68, .78]) button(B, 0, v, .0145, BRASS, BRASSD);
  for (const sg of [-1, 1]) patchPocket(B, sg * .58, .72, .2, .15, P.kl, P.kd, [BRASS, BRASSD]);
  belt(B, .33, .4, '#5a3218', BRASS, '#5a3218');
  for (const sg of [-1, 1]) B.poly([[sg * .03, .86], [sg * .4, .915], [sg * .3, 1], [sg * .02, 1]], P.kl, OUT, .007);                     // open collar points
  B.poly([[-.06, .99], [.06, .99], [0, .9]], '#f4efe2', OUT, .005);
  const cord = p => .735 + .2 * ((p + .6) / .75) ** 2 * (p < -.6 ? 1 : 0), slack = p => .735 - .07 * Math.sin(Math.PI * (-.6 - p) / .75) + .2 * ((p + .6) / .75) ** 2;   // whistle cord: a loop from the right shoulder into the pocket, on the side that shows
  for (const f of [cord, slack]) { edge(B, -1.35, -.6, f, .034, OUT, 24); edge(B, -1.35, -.6, f, .02, P.navy, 24); }
  B.spot(.58, .775, c => { c.fillStyle = '#23211f'; c.fillRect(-.052, -.013, .104, .028); c.lineWidth = .006; c.strokeStyle = SILV; c.strokeRect(-.052, -.013, .104, .028); });   // blank name plate
  for (const sg of [-1, 1]) { const P0 = sg * .78, P1 = sg * 1.62, lo = p => .865 + .012 * Math.cos((p - sg * 1.2) * 3), hi = () => .935, a = Math.min(P0, P1), b = Math.max(P0, P1); area(B, a, b, lo, hi, P.kl);   // shoulder boards: the ribbon at the sleeve end, a button at the collar end
    for (const [q0, q1, col] of [[.72, .84, '#b5242c'], [.84, .96, '#28407e']]) { const x = lerp(P0, P1, q0), y = lerp(P0, P1, q1); area(B, Math.min(x, y), Math.max(x, y), lo, hi, col, 8); } edge(B, a, b, lo, .009, OUT); edge(B, a, b, hi, .009, OUT); for (const p of [P0, P1]) B.vline(p, lo(p), .935, .011, OUT); button(B, lerp(P0, P1, .22), .9, .0125, BRASS, BRASSD); }
  B.vline(Math.PI, .41, .93, .008, P.kd);
}
// the flat top of the cap as cloth: opaque, a piped seam and a covered button (without it the pale crown reads as a glass bowl)
const capTop = h => { const deco = h.deco; h.deco = (c, A) => { const F = hatFrame(A, h, c), r = F.R * F.o.r1, [x, y] = F.P(0, F.e1), el = k => { c.beginPath(); c.ellipse(x, y, r * k, r * h.k * k, F.ang, 0, Math.PI * 2); };
  c.save(); F.crown(); c.clip(); el(.99); c.fillStyle = '#c3a163'; c.fill(); el(.8); c.lineWidth = F.R * .03; c.strokeStyle = P.kd; c.stroke(); el(.07); c.fillStyle = P.kd; c.fill(); c.restore(); deco(c, A); }; return h; };
// the back of the head: short hair combed down from the crown to a tapered neckline, a clipped band under it, his own neck below
const crop = (Hd, col, hl, y, side) => { const g = Hd.back; if (g < .02) return; Hd.frame(c => { const x0 = -Hd.fx * .35, line = d => { c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(-1.2, y + .34 - d); c.quadraticCurveTo(-.78, y + .3 - d, -.62, y + .02 - d); c.quadraticCurveTo(0, y - .1 - d, .62, y + .02 - d); c.quadraticCurveTo(.78, y + .3 - d, 1.2, y + .34 - d); c.lineTo(1.2, 1.3); c.closePath(); };
  c.globalAlpha = g; c.lineCap = 'round'; line(.17); c.fillStyle = 'rgba(30,24,26,.42)'; c.fill(); line(0); c.fillStyle = col; c.fill(); c.save(); line(0); c.clip(); c.strokeStyle = hl; c.lineWidth = .035;
  for (const [a, l] of [[-.78, .3], [-.5, .42], [-.2, .34], [.12, .42], [.42, .34], [.72, .3]]) { c.beginPath(); c.moveTo(x0 + a * .8, y + .2 + l); c.quadraticCurveTo(x0 * .6 + a, y + .3, x0 * .5 + a * .92, y + .1); c.stroke(); }
  if (side) { c.strokeStyle = side; c.lineWidth = .05; for (const a of [-.98, -.88, -.76, .76, .88, .98]) { c.beginPath(); c.moveTo(a, y + .72); c.quadraticCurveTo(a * 1.02, y + .5, a * .94, y + .26); c.stroke(); } } c.restore();
  c.strokeStyle = 'rgba(60,28,20,.5)'; c.lineWidth = .035; c.beginPath(); c.moveTo(-.26, y - .34); c.quadraticCurveTo(0, y - .4, .26, y - .34); c.stroke(); c.globalAlpha = 1; }); };
const def = {
  name: 'police', from: 'commander', base: P.k, hairCol: null, brow: P.h, browMin: 1, legCol: '#54431f', mouthY: -.57,
  G: { ...G_TALL, TL: .64, th: .37, sh: .37, shW: .13 }, bodyW: 1.34, top: .88, flare: 1.02,
  hat: capTop(peakHat({ col: P.k, colD: P.kd, colL: P.kl, band: '#8a6c36', bandH: .16, r1: 1.1, tilt: .06, e0: .68, k: .2 }, { visor: '#2a1b12', badge: cockade(SILV, '#5d666f', SILV), by: .12, cord: '#4a2a14' })),
  hair(Hd) { if (Hd.back < .98) for (const sg of [-1, 1]) Hd.side(sg, -.22, .6, .15, P.h); crop(Hd, P.h, P.hl, -.3); }, face: tache('full', P.h, P.hl),
  costume: policeCostume, boot: { col: '#5a3218', sole: '#1f120a', lace: '#2c180c' },
  EX: { calm: { open: .62, browA: 1, smile: .12, mw: .12 }, smile: { open: .6, browA: 1, smile: .8, mw: .16 }, angry: { open: .6, lidTilt: .9, browA: 1, browTilt: .95, browY: -.06, smile: -.7, mw: .13 } },
};
export const POLICE = inTone(def, TONE.brown, P.kl);
