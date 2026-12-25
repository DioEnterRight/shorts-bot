// cast/in_saree.js (Cons & Coins): SAREE, a woman in a silk saree [pack NURSE: bell skirt, bun, lashes].
// Crimson saree with a gold zari border, front pleats, the pallu across the chest over her left shoulder and loose down the back; bottle-green blouse on the right side;
// middle-parted black hair in a low bun with a string of jasmine (the one strong trait), small round bindi, gold jhumkas, necklace, gold bangles. Wheat skin.
import { OUT, GOLD, GOLDD, TONE, inTone, blush, lashes, blob, nape, PARTED_MID, lowBun, ears, jhumka, area, edge, flowEnd, zari, print, buti, G_SLIM, lerp, clamp } from './in_kit.js';
const S = { r: '#b3203f', rl: '#d8476a', rd: '#6d0c22', g: '#1c6b4a', gl: '#2f8f66', gd: '#0c3524', z: '#e9b63f', h: '#1f181d', hl: '#5a4c56' };
const up = p => lerp(.43, 1.02, clamp((p + 1.5) / 2.0));   // upper edge of the drape: from the right hip up to the left shoulder
function sareeCostume(B) {
  B.band(0, 1, S.r);
  area(B, -1.75, .6, p => Math.max(up(p), p < -1.15 ? .5 : 0), 1.05, S.g); area(B, 2.55, 4.55, .5, 1.05, S.g); B.band(.955, 1, S.g);                                        // blouse: front right, back right
  B.hline(.955, .012, S.z, -1.8, .4); B.hline(.5, .012, OUT, 2.55, 4.6); B.hline(.475, .02, S.z, 2.55, 4.6);
  print(B, .16, .4, .085, .4, buti(S.z, .0115), (p) => p > -.62 && p < .62);                                                        // small gold butis on the skirt
  for (let i = -3; i <= 3; i++) B.curve([[i * .045, .435], [i * .09, .25], [i * .15, .1]], .009, S.rd);                                // front pleats, tucked at the waist
  B.curve([[-.5, .1], [-.3, .3], [-.12, .43]], .012, S.rd); B.curve([[.5, .1], [.3, .3], [.12, .43]], .012, S.rd);
  zari(B, .035, .105, S.z, GOLDD, S.rd, .16);                                                                                        // zari hem
  const lo = p => up(p) - .1 * clamp((p + 1.6) / .55); area(B, -1.6, 1.45, lo, up, S.z); edge(B, -1.6, 1.45, up, .01, OUT); edge(B, -1.6, 1.45, lo, .008, GOLDD);     // border of the pallu across the chest
  for (const d of [.17, .25, .33]) edge(B, -1.35, 1.4, p => Math.max(.44, up(p) - d), .008, S.rd);                                     // folds of the drape
  edge(B, -1.6, 1.6, p => .43 + .012 * Math.sin(p * 3), .012, S.rd);                                                                // tucked waist
  area(B, 1.25, 3.55, .2, 1, S.r); for (const p of [1.6, 1.95, 2.35, 2.75, 3.15]) B.vline(p, .22, .97, .009, S.rd);                              // pallu down the back from the left shoulder
  B.panel(1.25, 3.55, .2, .36, S.z); for (const v of [.2, .255, .305, .36]) B.hline(v, .008, S.rd, 1.25, 3.55); B.vline(1.25, .2, 1, .011, OUT); B.vline(3.55, .2, 1, .011, OUT);
  for (let i = 0; i <= 15; i++) B.vline(lerp(1.28, 3.52, i / 15), .165, .2, .01, S.z);                                                // tassels
  B.curve([[-.34, .97], [-.2, .9], [0, .865], [.2, .9], [.34, .97]], .016, OUT); B.curve([[-.34, .97], [-.2, .9], [0, .865], [.2, .9], [.34, .97]], .0085, GOLD);   // necklace
  B.spot(0, .855, c => { c.beginPath(); c.arc(0, 0, .02, 0, 7); c.fillStyle = GOLD; c.fill(); c.lineWidth = .008; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(0, 0, .008, 0, 7); c.fillStyle = S.r; c.fill(); });
}
// from behind: a centre parting from the crown, oiled hair combed down both sides into the bun, one soft shine on each side
const combed = Hd => { const g = clamp((Hd.back - .5) * 2), x = -Hd.fx * .98, y = -.22; Hd.frame(c => { c.save(); c.globalAlpha = g; c.beginPath(); c.arc(0, 0, .97, 0, 7); c.clip(); c.lineCap = 'round'; const top = x * .35;
  c.strokeStyle = TONE.wheat.skin; c.lineWidth = .026; c.beginPath(); c.moveTo(top * .8, 1.0); c.quadraticCurveTo(top, .7, lerp(top, x, .5), .34); c.stroke();
  c.strokeStyle = S.hl; c.lineWidth = .034; for (const sg of [-1, 1]) for (const [o, h, l] of [[.3, .72, .14], [.58, .5, .02], [.82, .18, -.12], [.9, -.3, -.3]]) { c.beginPath(); c.moveTo(top + sg * o * .35, .92 - o * .16); c.bezierCurveTo(top + sg * o, h + .12, x + sg * (.42 + o * .55), l + .22, x + sg * .4, y + l * .8); c.stroke(); }
  c.restore(); }); };
const def = {
  name: 'saree', from: 'nurse', base: S.r, hairCol: S.h, brow: S.h, browMin: 1, stride: .5, amp: .62,
  G: { ...G_SLIM, BW: .18, TL: .72, th: .25, sh: .25, handL: .12, handW: .082, bootK: .92 }, bodyW: 1.2, top: .74, flare: 1.26,
  hairBack(Hd) { if (Hd.back <= .5) lowBun(Hd, S.h, S.hl, '#f2c84a'); },
  hair(Hd) { Hd.side(-1, -.35, .6, .13, S.h); Hd.side(1, -.35, .6, .13, S.h); nape(Hd, S.h, -.4, { colL: S.hl }); },
  hairTop(Hd) { blob(Hd, PARTED_MID, S.h, [[-.2, 1.0, -.75, .55], [.2, 1.0, .75, .55], [-.45, 1.0, -.9, .5]], S.hl); if (Hd.back < .5) Hd.frame(c => { c.beginPath(); c.moveTo(.2 * Hd.fx, .87); c.lineTo(.12 * Hd.fx, 1.1); c.lineWidth = .035; c.strokeStyle = S.hl; c.stroke(); });
    ears(Hd, c => jhumka(c)); if (Hd.back > .5) combed(Hd); if (Hd.back > .5) lowBun(Hd, S.h, S.hl, '#f2c84a'); },
  face(c, E) { blush(c, TONE.wheat); lashes(c, E); c.beginPath(); c.arc(0, .34, .05, 0, 7); c.fillStyle = '#b3122c'; c.fill(); },
  extra(Hd, s) { flowEnd(Hd, s, { y0: -1.2, len: 1.9, w: .5, col: S.r, colD: S.rd, border: S.z, fringe: S.z, side: -1 }); },
  costume: sareeCostume, boot: { col: '#c98a2c', sole: '#5a3414', lace: null },
  EX: { calm: { open: .8, browA: 1, browY: .03, smile: .5, mw: .14 }, smile: { open: .7, browA: 1, browY: .04, smile: .95, mw: .19 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.5, mw: .12 }, angry: { open: .6, lidTilt: .6, browA: 1, browTilt: .75, browY: -.05, smile: -.6, mw: .12 } },
};
export const SAREE = inTone(def, TONE.wheat, GOLD, .18);
