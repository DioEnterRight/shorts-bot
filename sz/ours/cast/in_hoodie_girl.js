// cast/in_hoodie_girl.js (Cons & Coins): HOODIE GIRL, a college girl on a winter morning in Delhi [pack REPORTER: a long braid]. CASUAL.
// A big mustard yellow hoodie with the hood down on her back, white drawstrings and a front pocket, olive cargo trousers with flap pockets, white laced sneakers with a grey sole, a thick black
// braid over her left shoulder (the one strong trait; from behind that is the left of the picture), a steel water bottle clipped at her right hip, small studs. Brown skin.
import { OUT, GOLD, SILV, TONE, inTone, blush, lashes, blob, ears, ribs, area, edge, button, lerp } from './in_kit.js';
const C = { m: '#e6a519', ml: '#f7c64c', md: '#96650a', mi: '#6d4706', k: '#59663a', kl: '#76854f', kd: '#2c351a', w: '#fbf7ea', h: '#241a1d', hl: '#9a7a84', hd: '#6e565e', t: '#2f8f8a' };
const HP = Math.PI / 2, PI = Math.PI;
// a point of the body's own space: lat = towards her left, dep = towards her front (both in body half-widths), v up the torso
const at = (B, lat, dep, v) => [B.bx(v) + B.W * (lat * B.X(HP) + dep * B.X(0)), v * B.L + B.W * (lat * B.Yb(HP) + dep * B.Yb(0)) * .9];
const hull = P => { const p = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = q => { const h = []; for (const z of q) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], z) <= 0) h.pop(); h.push(z); } h.pop(); return h; }; return half(p).concat(half(p.slice().reverse())); };
// the hood lying flat on her back: a collapsed pouch that starts at the collar, in the body's space
function hood(c, B, under) {
  const P = []; for (let i = 0; i <= 8; i++) for (let j = 0; j < 14; j++) { const e = -HP + PI * i / 8, a = j / 14 * PI * 2; const low = Math.max(0, -Math.sin(e)); P.push(at(B, (.64 - .1 * low) * Math.cos(e) * Math.sin(a), -.86 + .2 * Math.cos(e) * Math.cos(a), .83 + .15 * Math.sin(e))); }
  const H = hull(P), path = () => { c.beginPath(); H.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); };
  const rim = d => { c.beginPath(); for (let i = 0; i <= 12; i++) { const u = -1 + i / 6, q = at(B, .64 * u, -1.15 + .22 * u * u, .9 - d * (1 - u * u)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } };
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; if (under) c.globalCompositeOperation = 'destination-over';
  if (under) { path(); c.lineWidth = B.wOut * 1.15; c.strokeStyle = OUT; c.stroke(); rim(.2); c.lineWidth = .016; c.strokeStyle = C.md; c.stroke(); path(); c.fillStyle = C.m; c.fill(); }   // (behind: the stroke first, then the fill goes under it)
  else {   // a folded pouch that hangs from the collar: closed, its mouth only a dark fold under a rolled rim, two creases below it
    const fold = (v, dip, w) => { c.beginPath(); for (let i = 0; i <= 12; i++) { const u = -1 + i / 6, q = at(B, w * u, -1.06 + .1 * u * u, v - dip * (1 - u * u)); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } };
    path(); c.lineWidth = B.wOut * 2; c.strokeStyle = OUT; c.stroke(); path(); c.fillStyle = C.ml; c.fill(); c.save(); path(); c.clip();
    fold(.93, .07, .6); c.lineWidth = .034; c.strokeStyle = C.mi; c.stroke(); fold(.955, .07, .6); c.lineWidth = .012; c.strokeStyle = C.md; c.stroke();
    fold(.84, .06, .44); c.lineWidth = .011; c.strokeStyle = C.md; c.stroke(); fold(.77, .04, .28); c.stroke(); c.restore(); }
  c.restore();
}
// the braid over her left shoulder: plaits along a line in the body's space, from behind the ear down the front
const LINE = [[.82, -.2, 1.27], [1.12, .34, 1.1], [1.02, .9, .93], [.76, 1.18, .76], [.62, 1.24, .58], [.54, 1.22, .4]];
function braidPts(B) {
  const P = LINE.map(p => at(B, ...p)), out = [], N = 10;
  for (let i = 0; i < N; i++) { const t = i / (N - 1) * (P.length - 1), k = Math.min(P.length - 2, Math.floor(t)), u = t - k, p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)];
    const cr = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u * u + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u * u), dr = j => .5 * ((p2[j] - p0[j]) + 2 * (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u + 3 * (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * u * u);
    const n = [lerp(LINE[k][0], LINE[k + 1][0], u), lerp(LINE[k][1], LINE[k + 1][1], u)]; out.push({ x: cr(0), y: cr(1), a: Math.atan2(dr(1), dr(0)), i, r: .062 - .018 * i / (N - 1), k: B.K(Math.atan2(n[0] * .6, n[1])) }); }
  return out;
}
// pick = which plaits: the lower ones lie on the hoodie (painted with the body, so her arms pass in front), the upper ones go over the head's layer
function braid(c, B, front, pick = () => true) {
  const P = braidPts(B), set = P.filter(q => (q.k > -.12) === front && pick(q.i)); if (!set.length && !pick(P.length - 1)) return;
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round'; if (!front) c.globalCompositeOperation = 'destination-over';
  const oval = (q, side, sx, sy) => { c.beginPath(); const s = side * q.r * .34; c.ellipse(q.x - Math.sin(q.a) * s, q.y + Math.cos(q.a) * s, q.r * sx, q.r * sy, q.a + side * .62, 0, 7); };
  for (const q of set) for (const side of [-1, 1]) { oval(q, side, 1.02, .68); c.lineWidth = B.wOut * 1.7; c.strokeStyle = OUT; if (front) { c.stroke(); c.fillStyle = C.h; c.fill(); c.beginPath(); c.ellipse(q.x, q.y, q.r * .5, q.r * .12, q.a + side * .62, side < 0 ? .3 : 3.4, side < 0 ? 2.8 : 5.9); c.lineWidth = .014; c.strokeStyle = C.hl; c.stroke(); } else { c.stroke(); c.fillStyle = C.h; c.fill(); } }
  const e = P[P.length - 1];
  if ((e.k > -.12) === front && pick(e.i)) { c.translate(e.x, e.y); c.rotate(e.a + HP);   // the tie and the loose end
    c.beginPath(); c.moveTo(-.022, -.05); c.quadraticCurveTo(-.07, -.11, -.038, -.15); c.quadraticCurveTo(-.004, -.11, .008, -.155); c.quadraticCurveTo(.06, -.11, .022, -.05); c.closePath(); c.lineWidth = B.wOut * 1.7; c.strokeStyle = OUT; c.stroke(); c.fillStyle = C.h; c.fill();
    c.beginPath(); c.roundRect(-.038, -.068, .076, .032, .012); c.lineWidth = B.wOut * 1.5; c.stroke(); c.fillStyle = C.t; c.fill(); }
  c.restore();
}
let seen = null;
function hoodieCostume(B) {
  const c = B.c, behind = B.K(PI) > .3;   // (from the side the hood stays behind the body, also while the walk twists it)
  B.band(0, 1, C.m);
  B.band(0, .25, C.k); B.vline(0, 0, .25, .012, C.kd); B.vline(PI, 0, .25, .01, C.kd);                                                   // cargo trousers
  for (const sg of [-1, 1]) { const p = sg * 1.02; B.panel(p - .32, p + .32, .03, .165, C.kl); for (const q of [p - .32, p + .32]) B.vline(q, .03, .17, .009, OUT); B.hline(.035, .009, OUT, p - .32, p + .32); B.panel(p - .36, p + .36, .155, .205, C.k); B.hline(.155, .011, OUT, p - .36, p + .36); B.hline(.207, .007, C.kd, p - .36, p + .36); button(B, p, .178, .011); }
  B.band(.25, .325, C.md); ribs(B, -3.1, 3.1, .255, .32, .095, .008, C.ml); B.hline(.25, .013, OUT); B.hline(.325, .01, OUT);             // ribbed welt
  B.poly([[-.55, .34], [.55, .34], [.55, .42], [.34, .53], [-.34, .53], [-.55, .42]], C.ml, OUT, .011); for (const sg of [-1, 1]) B.curve([[sg * .36, .515], [sg * .53, .42], [sg * .53, .35]], .008, C.md);   // front pocket
  // the hood's neck roll and the two drawstrings
  const roll = p => .84 - .1 * Math.max(0, Math.cos(p)) ** 2;
  area(B, -PI, PI, roll, 1.05, C.ml, 72); edge(B, -PI, PI, roll, .014, OUT, 72); edge(B, -PI, PI, p => roll(p) + .04, .008, C.md, 72);
  B.poly([[-.34, 1], [.34, 1], [0, .86]], C.mi, OUT, .009);
  for (const [sg, len] of [[-1, .6], [1, .64]]) { const pts = [[sg * .13, .85], [sg * .16, .74], [sg * .14, len]]; B.curve(pts, .022, OUT); B.curve(pts, .012, C.w); B.spot(sg * .14, len - .012, q => { q.beginPath(); q.roundRect(-.012, -.028, .024, .032, .006); q.fillStyle = SILV; q.fill(); q.lineWidth = .007; q.strokeStyle = OUT; q.stroke(); }); }
  B.spot(-.8, .215, bottle);
  seen = { m: c.getTransform(), B, behind };
  if (!behind) { c.restore(); hood(c, B, true); c.save(); B.egg(); c.clip(); }
}
// a steel bottle with a black cap on a loop (metres, y up)
function bottle(q) {
  q.lineJoin = 'round'; q.lineCap = 'round'; q.beginPath(); q.moveTo(.004, .2); q.quadraticCurveTo(.05, .2, .02, .128); q.lineWidth = .022; q.strokeStyle = OUT; q.stroke(); q.lineWidth = .009; q.strokeStyle = SILV; q.stroke();
  q.beginPath(); q.roundRect(-.046, -.115, .092, .205, .03); const g = q.createLinearGradient(-.046, 0, .046, 0); g.addColorStop(0, '#7f8894'); g.addColorStop(.4, '#e9edf1'); g.addColorStop(.62, '#ffffff'); g.addColorStop(1, '#9aa3ae'); q.fillStyle = g; q.fill(); q.lineWidth = .013; q.strokeStyle = OUT; q.stroke();
  q.beginPath(); q.moveTo(-.046, .04); q.lineTo(.046, .04); q.moveTo(-.046, -.07); q.lineTo(.046, -.07); q.lineWidth = .006; q.strokeStyle = '#8d96a2'; q.stroke();
  q.beginPath(); q.roundRect(-.028, .09, .056, .042, .008); q.fillStyle = '#2b2a33'; q.fill(); q.lineWidth = .011; q.strokeStyle = OUT; q.stroke();
}
// the back of her head: a centre parting and the hair drawn across to the braid on her left
function backHead(Hd) {
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); c.lineTo(1.2, -.08); c.bezierCurveTo(.66, -.62, .1, -.5, -.14, -.4); c.bezierCurveTo(-.5, -.3, -.86, -.26, -1.2, .08); c.closePath(); c.fillStyle = C.h; c.fill(); c.lineCap = 'round'; c.lineWidth = .045; c.strokeStyle = OUT; c.stroke();
    // (seen from behind her left is on the left of the picture; the strands run there, to the start of the braid)
    for (const [x0, y0, cx, cy] of [[.92, .5, .2, .5], [.96, .08, .2, -.08], [.6, -.3, .1, -.36], [.3, .9, -.34, .8], [-.5, .84, -.86, .4], [.1, .26, -.4, -.14]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(cx, cy, -.82, -.24); c.lineWidth = .032; c.strokeStyle = C.hd; c.stroke(); }
    c.beginPath(); c.moveTo(.04, 1.0); c.quadraticCurveTo(.1, .66, -.02, .4); c.lineWidth = .05; c.strokeStyle = TONE.brown.skin; c.stroke(); c.globalAlpha = 1; });
}
// hair drawn back from a side parting into the braid; a few loose wisps at the forehead
const TOP = c => { c.beginPath(); c.moveTo(-1.05, -.3); c.bezierCurveTo(-1.26, .72, -.64, 1.2, .06, 1.2); c.bezierCurveTo(.74, 1.2, 1.26, .72, 1.06, -.3); c.lineTo(.93, -.04); c.bezierCurveTo(.9, .36, .66, .62, .34, .72); c.quadraticCurveTo(.06, .8, -.3, .94); c.quadraticCurveTo(-.34, .74, -.56, .66); c.quadraticCurveTo(-.9, .46, -.92, .02); c.closePath(); };
const stud = c => { c.beginPath(); c.arc(0, 0, .065, 0, 7); c.lineWidth = .055; c.strokeStyle = OUT; c.stroke(); c.fillStyle = GOLD; c.fill(); };
const def = {
  name: 'hoodie_girl', from: 'reporter', casual: 1, base: C.m, hairCol: null, brow: C.h, browMin: 1, legCol: '#3f4a28', stride: .72,
  hair(Hd) { if (Hd.back < .6) { Hd.side(-1, -.4, .6, .11, C.h); Hd.side(1, -.4, .6, .16, C.h); } if (Hd.back > .02) backHead(Hd); },
  hairTop(Hd) {
    if (Hd.back < .6) blob(Hd, TOP, C.h, [[-.32, .98, -.9, .2], [-.2, 1.06, .5, .98], [.3, .9, .96, .22]], C.hl);
    ears(Hd, stud, -.4);
    if (Hd.back > .6) for (const sg of [-1, 1]) Hd.frame(c => { c.save(); c.translate(sg * 1.01, -.2); c.beginPath(); c.ellipse(sg * .03, 0, .12, .18, 0, 0, 7); c.fillStyle = TONE.brown.skin; c.fill(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke(); c.translate(sg * .04, -.2); stud(c); c.restore(); });
  },
  extra(Hd) {
    if (!seen) return; const c = Hd.c, B = seen.B; c.save(); c.setTransform(seen.m);
    if (seen.behind) hood(c, B, false);
    braid(c, B, true); braid(c, B, false); c.restore();
  },
  G: { R: .26, TL: .64, BW: .19, th: .35, sh: .35, ua: .3, fa: .29, shW: .15, shDrop: .16, hipW: .08, foot: .092, handL: .125, handW: .086, cuffL: .075, bootK: 1.2 }, bodyW: 1.52, top: .86, flare: 1.04, arm: [.06, .52, -.77], sp: .98,
  face(c, E) { blush(c, TONE.brown, -.33); lashes(c, E); },
  costume: hoodieCostume, boot: { col: '#f4f1e8', sole: '#7f8896', lace: '#c2410c' },
  EX: { calm: { open: .7, browA: 1, browY: .02, smile: .5, mw: .14 }, smile: { open: .66, browA: 1, smile: 1, mw: .2 } },
};
export const HOODIE_GIRL = inTone(def, TONE.brown, C.ml, .55);
