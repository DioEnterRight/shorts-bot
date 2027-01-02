// cast/cast_en.js (Cons & Coins, on the ORG engine): the people of our English films, one costume file each (en_<name>.js). Same rules and gate as the Indian cast (cast_in.js, sz/ours/CHARACTER_STANDARD.md).
// CAST_EN = accepted by the strict judge at rough, mid and final. EN_OPEN = built, not accepted yet: the test tools see them, a film does not use them.
import { exOf } from './costumes.js';
import { US_GIRL, US_GIRL_SACK } from './en_girl.js';
import { US_MOTHER } from './en_mother.js';
import { US_PRINTER } from './en_printer.js';
import { US_FATHER } from './en_father.js';
import { US_GROCER } from './en_grocer.js';
import { US_NEIGHBOR } from './en_neighbor.js';
export { exOf };
export const CAST_EN = { us_girl: US_GIRL, us_mother: US_MOTHER, us_printer: US_PRINTER, us_father: US_FATHER, us_grocer: US_GROCER, us_neighbor: US_NEIGHBOR };
export const EN_OPEN = {};
// another dress of the same person: no proof, no verdict
export const EN_FORMS = { us_girl_sack: US_GIRL_SACK };
export const EN_GROUPS = { village_1938: ['us_girl', 'us_mother', 'us_printer', 'us_father', 'us_grocer', 'us_neighbor'] };
export default CAST_EN;
