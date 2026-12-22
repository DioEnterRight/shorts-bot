// cast/in_ghagra.js (Cons & Coins): GHAGRA, a woman in a ghagra and odhni [pack LADY_FLOWERS: flared skirt].
// Flared magenta ghagra with gold borders and small mirrors, its pleats and hem swaying, green choli, a yellow odhni over her head, across her chest and flowing behind
// (the one strong trait), gold jhumkas, bangles, small round bindi, black hair parted in the middle. Wheat skin.
import { OUT, GOLD, GOLDD, TAU, TONE, inTone, LWH, blush, lashes, blob, nape, PARTED_MID, ears, jhumka, area, edge, flowEnd, G_SLIM, lerp, clamp } from './in_kit.js';
const Q = { m: '#c0246c', md: '#6e0d3a', ml: '#e0569a', g: '#1f7360', gd: '#0d3a30', y: '#f6bd2b', yd: '#b07710', r: '#c8323c', h: '#1f181d', hl: '#5a4c56' };
const hem = t => p => .05 + .018 * Math.sin(p * 7 + t * 3.2);
const mirror = c => { c.beginPath(); c.arc(0, 0, .017, 0, TAU); c.fillStyle = '#dff1f6'; c.fill(); c.lineWidth = .008; c.strokeStyle = GOLD; c.stroke(); };
function ghagraCostume(B) {
  const t = B.t || 0, sway = p => .09 * Math.sin(t * 3.2 + p * 2);
  B.band(0, 1, Q.g);
  B.band(0, .5, Q.m);
  for (let i = 0; i < 16; i++) { const p = -Math.PI + i * TAU / 16 + .19; for (const [d, w, col] of [[0, .011, Q.md], [.09, .006, Q.ml]]) B.curve([[p * 1 + d, .47], [p + d + sway(p) * .6, .3], [p + d + sway(p), .12]], w, col); }
  // gold border that lifts and falls with the walk
  const lo = hem(t), hi = p => lo(p) + .075; area(B, -Math.PI, Math.PI, lo, hi, GOLD, 90); edge(B, -Math.PI, Math.PI, hi, .009, OUT, 90); edge(B, -Math.PI, Math.PI, lo, .009, OUT, 90);
  edge(B, -Math.PI, Math.PI, p => lo(p) + .038, .012, Q.r, 90);
  for (let p = -3.0; p < 3.1; p += .42) { B.spot(p, lo(p) + .14, mirror); B.spot(p + .21, .34 + .01 * Math.sin(p * 3 + t * 3), mirror); }
  B.band(.485, .53, GOLD); B.hline(.485, .01, OUT); B.hline(.53, .008, OUT);
  B.curve([[-.3, .97], [-.16, .9], [0, .875], [.16, .9], [.3, .97]], .016, OUT); B.curve([[-.3, .97], [-.16, .9], [0, .875], [.16, .9], [.3, .97]], .0085, GOLD);
  // the odhni: from her left shoulder across the chest to the right hip, and down the back
  const up = p => lerp(.55, 1.04, clamp((p + 1.2) / 1.9)), dn = p => up(p) - .17;
  area(B, -1.5, 1.3, p => Math.max(.5, dn(p)), up, Q.y); edge(B, -1.5, 1.3, up, .012, OUT); edge(B, -1.5, 1.3, p => Math.max(.5, dn(p)), .012, OUT);
  edge(B, -1.3, 1.2, p => Math.max(.52, dn(p) + .03), .012, Q.r); edge(B, -1.3, 1.2, p => Math.max(.53, up(p) - .08), .007, Q.yd);
  area(B, 1.9, 4.4, p => .3 + .02 * Math.sin(p * 5 + t * 3), 1.05, Q.y);
  for (const p of [2.3, 2.75, 3.2, 3.65, 4.05]) B.curve([[p, .96], [p + sway(p) * .5, .65], [p + sway(p), .34]], .009, Q.yd);
  edge(B, 1.9, 4.4, p => .36 + .02 * Math.sin(p * 5 + t * 3), .02, Q.r); edge(B, 1.9, 4.4, p => .3 + .02 * Math.sin(p * 5 + t * 3), .012, OUT);
  for (const p of [1.9, 4.4]) B.vline(p, .3, .97, .012, OUT);
}
// the odhni over the head (head units): a hood of cloth behind the face, a band of it over the crown
const hood = (c, x, dip) => {   // dip: how low the middle of the lower edge hangs (in front it goes up behind the chin)
  c.beginPath(); c.moveTo(x - .98, -1.5); c.bezierCurveTo(x - 1.08, -1.0, x - 1.34, -.75, x - 1.28, .05); c.bezierCurveTo(x - 1.24, .9, x - .75, 1.34, x, 1.34); c.bezierCurveTo(x + .75, 1.34, x + 1.24, .9, x + 1.28, .05); c.bezierCurveTo(x + 1.34, -.75, x + 1.08, -1.0, x + .98, -1.5); c.quadraticCurveTo(x, dip, x - .98, -1.5); c.closePath(); };
const cloth = (c, Hd, path) => { path(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); path(); c.fillStyle = Q.y; c.fill(); };
const def = {
  name: 'ghagra', from: 'lady_flowers', base: Q.m, hairCol: Q.h, brow: Q.h, browMin: 1, stride: .5, amp: .62,
  G: { ...G_SLIM, BW: .18, TL: .72, th: .25, sh: .25, handL: .12, handW: .082, bootK: .92 }, bodyW: 1.22, top: .72, flare: 1.35,
  hairBack(Hd) { if (Hd.back <= .5) Hd.frame(c => { const x = -Hd.fx * .3; cloth(c, Hd, () => hood(c, x, -.45)); c.lineWidth = .04; c.strokeStyle = Q.yd; for (const s of [-1.12, 1.12]) { c.beginPath(); c.moveTo(x + s * .88, -1.3); c.quadraticCurveTo(x + s * 1.08, -.4, x + s * .96, .6); c.stroke(); } }); },
  hair(Hd) { Hd.side(-1, -.35, .6, .13, Q.h); Hd.side(1, -.35, .6, .13, Q.h); nape(Hd, Q.h, -.4, { colL: Q.hl }); },
  hairTop(Hd) {
    if (Hd.back > .5) { Hd.frame(c => { cloth(c, Hd, () => hood(c, 0, -1.7));
      c.beginPath(); c.moveTo(-.8, -1.535); c.quadraticCurveTo(0, -1.665, .8, -1.535); c.lineWidth = LWH(Hd) * 1.35; c.strokeStyle = Q.y; c.stroke();   // no seam: the odhni runs on into the cloth down her back
      c.strokeStyle = Q.yd; c.lineWidth = .04; c.lineCap = 'round'; for (const s of [-.55, 0, .55]) { c.beginPath(); c.moveTo(s * .5, 1.05); c.quadraticCurveTo(s * 1.45, -.2, s * .7, -1.36); c.stroke(); } }); return; }
    blob(Hd, PARTED_MID, Q.h, [[-.2, 1.0, -.75, .55], [.2, 1.0, .75, .55]], Q.hl);
    Hd.frame(c => { const x = -Hd.fx * .22, band = () => { c.beginPath(); c.moveTo(x - 1.22, -.05); c.bezierCurveTo(x - 1.3, .95, x - .7, 1.34, x, 1.34); c.bezierCurveTo(x + .7, 1.34, x + 1.3, .95, x + 1.22, -.05); c.lineTo(x + 1.04, .1); c.bezierCurveTo(x + .95, .7, x + .5, .93, x, .93); c.bezierCurveTo(x - .5, .93, x - .95, .7, x - 1.04, .1); c.closePath(); };
      cloth(c, Hd, band); c.beginPath(); c.moveTo(x - 1.04, .1); c.bezierCurveTo(x - .95, .7, x - .5, .93, x, .93); c.bezierCurveTo(x + .5, .93, x + .95, .7, x + 1.04, .1); c.lineWidth = .075; c.strokeStyle = Q.r; c.stroke(); });
    ears(Hd, c => jhumka(c));
  },
  face(c, E) { blush(c, TONE.wheat); lashes(c, E); c.beginPath(); c.arc(0, .34, .05, 0, TAU); c.fillStyle = '#b3122c'; c.fill(); },
  extra(Hd, s) { flowEnd(Hd, s, { y0: -1.15, len: 2.05, w: .55, col: Q.y, colD: Q.yd, border: Q.r, fringe: Q.y, side: -1, seed: 3 }); },
  costume: ghagraCostume, boot: { col: '#c98a2c', sole: '#5a3414', lace: null },
  EX: { calm: { open: .8, browA: 1, browY: .03, smile: .55, mw: .14 }, smile: { open: .7, browA: 1, browY: .04, smile: .95, mw: .19 } },
};
export const GHAGRA = inTone(def, TONE.wheat, GOLD, .18);
