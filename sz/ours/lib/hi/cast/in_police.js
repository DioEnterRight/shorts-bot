// cast/in_police.js (Cons & Coins): POLICE, a police officer in khaki [pack COMMANDER / CAPTAIN: peaked cap, buttoned coat, belt].
// Khaki shirt with two flap pockets, plain shoulder boards with a red and blue ribbon, navy whistle cord (the one strong trait), blank name plate, brown belt with a brass
// buckle, khaki trousers, brown boots; khaki peaked cap with a plain round cockade (no state emblem, no force insignia, no lettering); neat black moustache. Brown skin.
import { OUT, BRASS, BRASSD, SILV, TONE, inTone, sideHair, hatFrame, tache, G_TALL, peakHat, cockade, belt, button, edge, patchPocket, boards, ribs, dots } from './in_kit.js';
const P = { k: '#b8975a', kl: '#d4b67c', kd: '#6b5228', t: '#a08048', navy: '#2b459c', h: '#1e191c', hl: '#4c4248' };
function policeCostume(B) {
  B.band(0, 1, P.k); ribs(B, -3.1, 3.1, .36, .95, .1, .0028, 'rgba(80,56,16,.28)');
  B.band(0, .33, P.t); B.vline(0, 0, .33, .012, P.kd); for (const p of [-.95, .95]) B.vline(p, .02, .33, .007, 'rgba(80,56,16,.55)'); B.vline(Math.PI, 0, .33, .01, P.kd);      // trousers: fly seam, creases
  for (const sg of [-1, 1]) B.poly([[sg * .62, .3], [sg * .98, .24], [sg * 1.0, .26], [sg * .64, .32]], null, P.kd, .007);              // trouser pockets
  B.vline(.03, .4, .92, .01, P.kd); for (const v of [.48, .58, .68, .78]) button(B, 0, v, .0145, BRASS, BRASSD);
  for (const sg of [-1, 1]) patchPocket(B, sg * .58, .72, .2, .15, P.kl, P.kd, [BRASS, BRASSD]);
  belt(B, .33, .4, '#5a3218', BRASS, '#5a3218');
  for (const sg of [-1, 1]) B.poly([[sg * .03, .86], [sg * .4, .915], [sg * .3, 1], [sg * .02, 1]], P.kl, OUT, .007);                     // open collar points
  B.poly([[-.06, .99], [.06, .99], [0, .9]], '#f4efe2', OUT, .005);
  const cord = p => .735 + .2 * ((p + .6) / .75) ** 2 * (p < -.6 ? 1 : 0), slack = p => .735 - .07 * Math.sin(Math.PI * (-.6 - p) / .75) + .2 * ((p + .6) / .75) ** 2;   // whistle cord: a loop from the right shoulder into the pocket, on the side that shows
  for (const f of [cord, slack]) { edge(B, -1.35, -.6, f, .034, OUT, 24); edge(B, -1.35, -.6, f, .02, P.navy, 24); }
  B.spot(.58, .775, c => { c.fillStyle = '#23211f'; c.fillRect(-.052, -.013, .104, .028); c.lineWidth = .006; c.strokeStyle = SILV; c.strokeRect(-.052, -.013, .104, .028); });   // blank name plate
  boards(B, P.kl, OUT, BRASS); for (const sg of [-1, 1]) B.spot(sg * 1.35, .92, c => { c.fillStyle = '#b5242c'; c.fillRect(-.064, -.024, .016, .044); c.fillStyle = '#28407e'; c.fillRect(-.048, -.024, .016, .044); });
  B.vline(Math.PI, .41, .93, .008, P.kd);
}
// the flat top of the cap as cloth: opaque, a piped seam and a covered button (without it the pale crown reads as a glass bowl)
const capTop = h => { const deco = h.deco; h.deco = (c, A) => { const F = hatFrame(A, h, c), r = F.R * F.o.r1, [x, y] = F.P(0, F.e1), el = k => { c.beginPath(); c.ellipse(x, y, r * k, r * h.k * k, F.ang, 0, Math.PI * 2); };
  c.save(); F.crown(); c.clip(); el(.99); c.fillStyle = '#c3a163'; c.fill(); el(.8); c.lineWidth = F.R * .03; c.strokeStyle = P.kd; c.stroke(); el(.07); c.fillStyle = P.kd; c.fill(); c.restore(); deco(c, A); }; return h; };
const def = {
  name: 'police', from: 'commander', base: P.k, hairCol: P.h, brow: P.h, browMin: 1, legCol: '#54431f', mouthY: -.57,
  G: { ...G_TALL, TL: .64, th: .37, sh: .37, shW: .13 }, bodyW: 1.34, top: .88, flare: 1.02,
  hat: capTop(peakHat({ col: P.k, colD: P.kd, colL: P.kl, band: '#8a6c36', bandH: .16, r1: 1.1, tilt: .06, e0: .68, k: .2 }, { visor: '#2a1b12', badge: cockade(SILV, '#5d666f', SILV), by: .12, cord: '#4a2a14' })),
  hair: sideHair(P.h, P.hl, { y0: -.22, k: .15 }), face: tache('full', P.h, P.hl),
  costume: policeCostume, boot: { col: '#5a3218', sole: '#1f120a', lace: '#2c180c' },
  EX: { calm: { open: .62, browA: 1, smile: .12, mw: .12 }, smile: { open: .6, browA: 1, smile: .8, mw: .16 }, angry: { open: .6, lidTilt: .9, browA: 1, browTilt: .95, browY: -.06, smile: -.7, mw: .13 } },
};
export const POLICE = inTone(def, TONE.brown, P.kl);
