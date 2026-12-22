// cast/in_himachali.js (Cons & Coins): HIMACHALI, a man from the hills [pack GENT_FLATCAP: round cap, waistcoat].
// Flat round wool Himachali cap with a bright woven band across its front (the one strong trait), sleeveless brown wool jacket with buttons and two pockets over a cream
// shirt, dark trousers, brown laced shoes, black hair and moustache. Wheat skin. No lettering, no badge.
import { OUT, TONE, inTone, sideHair, tache, mkHat, hatFrame, G_MID, button, ribs, area, edge } from './in_kit.js';
const H = { c: '#f1e8d4', cd: '#b4a688', j: '#77563d', jl: '#a37e5c', jd: '#3f2a1b', g: '#8d8a84', gl: '#b6b3ac', gd: '#5a5752', r: '#c6303b', y: '#f0bc35', n: '#1f7a52', t: '#3a3c48', h: '#201a1c', hl: '#544a4e' };
function hillCostume(B) {
  B.band(0, 1, H.c); B.vline(0, .3, .96, .009, H.cd);
  B.band(0, .27, H.t); B.vline(0, 0, .27, .012, '#1e2028'); B.vline(Math.PI, 0, .27, .01, '#1e2028'); B.hline(.27, .012, OUT);
  // the sleeveless jacket: all round, open in a narrow V at the neck
  area(B, .001, Math.PI * 2 - .001, .22, p => { const q = p > Math.PI ? Math.PI * 2 - p : p; return q < .42 ? .62 + q * .9 : 1.05; }, H.j, 90);
  ribs(B, -3.1, 3.1, .24, .84, .1, .003, 'rgba(40,20,8,.4)');
  for (let v = .3; v < .86; v += .09) B.hline(v, .004, 'rgba(255,226,190,.22)');
  B.hline(.22, .012, OUT); B.hline(.245, .008, H.jl);
  for (const sg of [-1, 1]) { const V = [[sg * .02, .63], [sg * .12, .73], [sg * .24, .84], [sg * .36, .95]]; B.curve(V, .03, OUT); B.curve(V, .016, H.jl);
    B.poly([[sg * .42, .38], [sg * .92, .38], [sg * .92, .415], [sg * .42, .415]], H.jl, H.jd, .006); B.poly([[sg * .22, .995], [sg * .03, .92], [sg * .03, 1]], '#fffaf0', OUT, .006); }
  for (const v of [.3, .4, .5, .58]) button(B, 0, v, .016, '#d9c9a2', H.jd);
  B.vline(0, .22, .62, .009, H.jd); B.vline(Math.PI, .25, .92, .008, H.jd);
}
// the woven band: only across the front of the cap, so it slides out of sight as the head turns away
const band = (c, A) => { const h = def.hat, F = hatFrame(A, h, c), y0 = F.o.e0 + .03, y1 = F.o.e0 + .27;
  const P = (ph, y) => { const r = F.rAt(y); return F.P(r * Math.sin(ph), y - F.kk * r * Math.cos(ph)); }, seen = [];
  for (let i = 0; i <= 40; i++) { const a = F.al + (-1.45 + 2.9 * i / 40), w = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(w) <= Math.PI / 2) seen.push(w); }
  if (seen.length < 2) return; seen.sort((p, q) => p - q);
  const strip = (a, b, col) => { c.beginPath(); seen.forEach((p, i) => { const q = P(p, a); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); seen.slice().reverse().forEach(p => c.lineTo(...P(p, b))); c.closePath(); c.fillStyle = col; c.fill(); };
  strip(y0, y1, H.r); strip(y0 + .05, y1 - .05, H.y);
  for (let i = -5; i <= 5; i++) { const a = F.al + i * .28, p = Math.atan2(Math.sin(a), Math.cos(a)); if (Math.abs(p) > 1.45) continue; const m = (y0 + y1) / 2;
    c.beginPath(); c.moveTo(...P(p - .11, m)); c.lineTo(...P(p, y1 - .055)); c.lineTo(...P(p + .11, m)); c.lineTo(...P(p, y0 + .055)); c.closePath(); c.fillStyle = i % 2 ? H.n : H.r; c.fill(); }
  c.lineWidth = F.R * .028; c.strokeStyle = OUT; for (const y of [y0, y1]) { c.beginPath(); seen.forEach((p, i) => { const q = P(p, y); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.stroke(); } };
const def = {
  name: 'himachali', from: 'gent_flatcap', base: H.j, hairCol: null, brow: H.h, browMin: 1, mouthY: -.57, legCol: '#2a2c36', stride: .72,
  hat: mkHat({ e0: .62, h: .42, r0: .89, r1: .95, col: H.g, colD: H.gd, colL: H.gl, tilt: .05, k: .17 }, band),
  hair: sideHair(H.h, null, { y0: -.28, k: .15, nY: -.58 }), face: tache('full', H.h, H.hl, null, .9),
  G: { ...G_MID, TL: .64, th: .32, sh: .32 }, bodyW: 1.3, top: .86, flare: 1.02,
  costume: hillCostume, boot: { col: '#5a3a24', sole: '#22140b', lace: '#2c180c' },
  EX: { calm: { open: .68, browA: 1, smile: .45, mw: .14 }, smile: { open: .55, browA: 1, smile: 1, mw: .2 } },
};
export const HIMACHALI = inTone(def, TONE.wheat, H.c, .2);
