// cast/in_ward_elder.js (Cons & Coins): WARD ELDER (Chacha in the story), the thin old patient who was once the best at carrom [pack ENGINEER: slim body].
// Pale blue striped hospital pyjamas with a buttoned shirt, a plain collar and one pocket, a white band round each wrist (the cuff), blue-grey slippers drawn as closed shoes;
// round steel glasses (the one strong trait), short white hair, thin on the crown, white stubble, tired eyes. Brown skin. Bare head. No lettering.
import { bags, spectacles, hash, SILVD } from './in_kit.js';
import { TOPI_BARE } from './in_topi.js';
import { pyjamas, GAME } from './ward_kit.js';
const beard = c => { c.fillStyle = 'rgba(250,248,244,.9)'; for (let i = 0; i < 44; i++) { const a = -2.72 + hash(i * 3.3) * 2.3, r = .56 + hash(i * 7.1) * .36; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r, .021, 0, 7); c.fill(); } };
export const WARD_ELDER = { ...TOPI_BARE, name: 'ward_elder', base: '#dbe7f6', brow: '#d9d5d6', bodyW: 1.1, legCol: '#36527f', glove: { ...TOPI_BARE.glove, cuff: '#ffffff' }, boot: { col: '#6f8fa8', sole: '#2c3f50', lace: null },
  face(c, E) { bags(c, WARD_ELDER, .4); beard(c); spectacles(c, WARD_ELDER, { kind: 'round', col: SILVD, lw: .045, r: .215 }); }, costume: B => pyjamas(B, { col: '#dbe7f6', line: '#6f97cf', dark: '#2f4f86', kind: 'stripe', skin: TOPI_BARE.skin }),
  EX: { ...TOPI_BARE.EX, ...GAME, cross: { open: .85, lidTilt: .9, browA: 1, browTilt: .95, browY: -.06, smile: -.5, mopen: .8, teeth: 1, tongue: 1, mw: .2 }, gone: { open: .3, lookY: -.7, browA: 1, browTilt: -.4, smile: -.3, mw: .1 } } };
