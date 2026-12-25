// cast/in_ward_elder.js (Cons & Coins): WARD ELDER (Chacha in the story), the thin old patient who was once the best at carrom [pack ENGINEER: slim body].
// Pale blue striped hospital pyjamas with a buttoned shirt, a plain collar and one pocket, a white band round each wrist (the cuff), blue-grey slippers drawn as closed shoes;
// round dark steel glasses (the one strong trait), short grey hair, thin on the crown, short white stubble, tired eyes. Brown skin. Bare head. No lettering.
import { bags, spectacles, hash, OUT } from './in_kit.js';
import { TOPI_BARE } from './in_topi.js';
import { pyjamas, GAME } from './ward_kit.js';
const ears = Hd => Hd.frame(c => { for (const sg of [-1, 1]) if (sg * Hd.fx > -.25) { c.beginPath(); c.ellipse(sg * -Hd.fz * 1.0, -.17, .13 + .03 * Math.max(0, sg * Hd.fx), .25, sg * -.1, 0, 7); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke(); c.fillStyle = WARD_ELDER.skin; c.fill(); } });
const beard = c => { c.strokeStyle = 'rgba(252,249,243,.82)'; c.lineWidth = .017; c.lineCap = 'round'; for (let i = 0; i < 58; i++) { const a = -2.72 + hash(i * 3.3) * 2.3, r = .58 + hash(i * 7.1) * .34, x = Math.cos(a) * r, y = Math.sin(a) * r, d = (hash(i * 5.7) - .5) * .02; c.beginPath(); c.moveTo(x, y); c.lineTo(x + d, y - .034); c.stroke(); } };
const { hairTop: hair } = TOPI_BARE;
export const WARD_ELDER = { ...TOPI_BARE, name: 'ward_elder', base: '#dbe7f6', brow: '#d9d5d6', bodyW: 1.1, legCol: '#36527f', glove: { ...TOPI_BARE.glove, cuff: '#ffffff' }, boot: { col: '#6f8fa8', sole: '#2c3f50', lace: null },
  hairTop(Hd) { hair(Hd); if (Hd.back <= .02) return;   // from behind: the grey hair runs down to the collar, a few strands, and ends in the same ink line as every head
    Hd.frame(c => { c.save(); c.globalAlpha = Hd.back; c.save(); c.beginPath(); c.arc(0, 0, 1, 0, 7); c.clip(); c.beginPath(); c.moveTo(-1.2, -.18); c.lineTo(1.2, -.18); c.lineTo(1.2, -.7); c.quadraticCurveTo(0, -1.12, -1.2, -.7); c.closePath(); c.fillStyle = '#8f8a8d'; c.fill();
      const x = -Hd.fx * .22; c.strokeStyle = '#d3cfd0'; c.lineWidth = .04; c.lineCap = 'round'; for (const [a, y, l] of [[-.62, -.3, .2], [-.36, -.46, .24], [-.1, -.52, .26], [.16, -.5, .25], [.42, -.42, .22], [.66, -.28, .18]]) { c.beginPath(); c.moveTo(x + a, y); c.quadraticCurveTo(x + a * .95, y - l * .5, x + a * .86, y - l); c.stroke(); } c.restore();
      c.beginPath(); c.arc(0, 0, 1.055, 0, 7); c.lineWidth = .125; c.strokeStyle = OUT; c.stroke(); c.restore(); });
    if (Hd.back > .5) ears(Hd); },
  face(c, E) { bags(c, WARD_ELDER, .4); beard(c); spectacles(c, WARD_ELDER, { kind: 'round', col: '#39424d', lw: .055, r: .225 }); }, costume: B => pyjamas(B, { col: '#dbe7f6', line: '#6f97cf', dark: '#2f4f86', kind: 'stripe', skin: TOPI_BARE.skin }),
  EX: { ...TOPI_BARE.EX, ...GAME, cross: { open: .85, lidTilt: .9, browA: 1, browTilt: .95, browY: -.06, smile: -.5, mopen: .8, teeth: 1, tongue: 1, mw: .2 }, gone: { open: .3, lookY: -.7, browA: 1, browTilt: -.4, smile: -.3, mw: .1 } } };
