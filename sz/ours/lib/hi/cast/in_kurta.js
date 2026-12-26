// cast/in_kurta.js (Cons & Coins): KURTA, a young man in a kurta-pyjama [pack ENGINEER: no hat, combed hair, open work coat → buttoned waistcoat].
// Mustard cotton kurta to the knee with an ivory embroidered hem and side slits over a wine red churidar pyjama (the legs); buttoned maroon bandhgala waistcoat with a welt pocket and a
// folded white handkerchief (the one strong trait); side-parted black hair, tan leather shoes. Almond skin. Any adult man in town, office or at a festival, 1950s to today.
import { OUT, TONE, inTone, blush, hairDo, G_MID, button, ribs, zari, buti, print, slit } from './in_kit.js';
const K = { k: '#e7a935', kl: '#f7cf78', kd: '#8f5a10', iv: '#f8f0dd', j: '#7d2136', jl: '#a5435a', jd: '#3d0d1a', ch: '#6d2a43', h: '#221b20', hl: '#5b4f58' };
function kurtaCostume(B) {
  B.band(0, 1, K.k); ribs(B, -3.1, 3.1, .18, .95, .11, .0028, 'rgba(120,74,10,.3)');                                              // cotton weave
  zari(B, .05, .115, K.iv, K.kd, '#b4482e', .22);                                                                                  // embroidered hem
  print(B, .18, .5, .08, .42, buti(K.iv, .011), (p, v) => Math.abs(Math.abs(p) - 1.57) < .16);
  for (const p of [-Math.PI / 2, Math.PI / 2]) slit(B, p, .17, .36, K.ch, OUT);                                                      // side slits: the churidar shows
  B.band(.54, 1, K.j); ribs(B, -3.1, 3.1, .55, .95, .075, .003, 'rgba(255,200,210,.12)'); B.hline(.54, .012, K.jd);                  // waistcoat
  B.poly([[-.1, .538], [.1, .538], [0, .6]], K.k, K.jd, .008);                                                                    // its cut-away front point
  B.vline(.03, .59, .93, .01, K.jd); for (const v of [.64, .715, .79, .865]) button(B, 0, v, .0155, '#e9d7a8', '#6f5620');
  B.band(.915, 1, K.jl); B.hline(.915, .009, K.jd); B.poly([[-.05, 1], [.05, 1], [.015, .915], [-.015, .915]], K.iv, K.jd, .005);   // stand collar
  B.poly([[.36, .745], [.68, .765], [.68, .793], [.36, .773]], K.jl, K.jd, .006);                                                   // welt pocket
  B.poly([[.39, .775], [.4, .845], [.52, .872], [.65, .855], [.65, .791]], '#fdfbf4', OUT, .007);                                 // folded handkerchief
  B.vline(Math.PI, .55, .9, .007, K.jd);                                                                                            // back seam
}
const def = {
  name: 'kurta', from: 'engineer', base: K.k, ...hairDo('parted', K.h, K.hl, { hl: [[-.45, .98, .3, 1.08], [-.1, .84, .6, .92], [-.62, .6, -.4, .9]] }),
  brow: K.h, browMin: 1, G: { ...G_MID, TL: .72, th: .3, sh: .3 }, bodyW: 1.22, top: .84, flare: 1.16, legCol: '#8a3a55',
  face(c) { blush(c, TONE.almond); },
  costume: kurtaCostume, boot: { col: '#a5672f', sole: '#4a2a14', lace: null },
  EX: { calm: { open: .68, browA: 1, smile: .5, mw: .15 }, smile: { open: .62, browA: 1, smile: .95, mw: .2 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 } },
};
export const KURTA = inTone(def, TONE.almond, K.k);
