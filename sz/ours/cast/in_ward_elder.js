// cast/in_ward_elder.js (Cons & Coins): WARD ELDER, the stubborn old patient, thin [pack ENGINEER: slim body]; the older man of cast/in_topi.js without his cap.
// Pale mint hospital pyjamas with a thin green check, a buttoned shirt with a plain collar and one pocket, a white band round each wrist (the cuff), blue-grey slippers drawn as closed shoes;
// short grey hair, thin on the crown (the one strong trait), grey moustache, tired eyes. Brown skin. No lettering.
import { bags } from './in_kit.js';
import { TOPI_BARE } from './in_topi.js';
import { pyjamas, GAME } from './ward_kit.js';
const { face: own } = TOPI_BARE;
export const WARD_ELDER = { ...TOPI_BARE, name: 'ward_elder', base: '#cfe5da', bodyW: 1.12, legCol: '#34594c', glove: { ...TOPI_BARE.glove, cuff: '#ffffff' }, boot: { col: '#6f8fa8', sole: '#2c3f50', lace: null },
  face(c, E) { bags(c, WARD_ELDER, .45); own(c, E); }, costume: B => pyjamas(B, { col: '#cfe5da', line: '#7fb39f', dark: '#3f7564', skin: TOPI_BARE.skin }), EX: { ...TOPI_BARE.EX, ...GAME } };
