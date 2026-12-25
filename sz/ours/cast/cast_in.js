// cast/cast_in.js (Cons & Coins): the channel's Indian characters on the Segment Zero rig (cast/figure.js), one file per costume, collected in CAST_IN (also the default export).
// Usage as for the pack cast: R6.make(ctx, CAST_IN.saree); expressions: R6.expr(exOf(CAST_IN.saree, 'calm', R6.EX)). Every def names the pack character it was copied from in `from`.
// Loose cloth (pallu, dupatta, muffler, gamcha, turban tail) sways by itself; a film adds S.wind (0-1) when the figure runs or the wind blows.
// The rules they follow and how each was checked: sz/ours/CHARACTER_STANDARD.md. Proof per character: sz/ours/cast/proof/<id>/. Hand props: cast/in_props.js.
import { exOf } from './costumes.js';
import { KURTA } from './in_kurta.js';
import { SAREE } from './in_saree.js';
import { POLICE } from './in_police.js';
import { CHAIWALA } from './in_chaiwala.js';
import { AUTO_DRIVER } from './in_auto.js';
import { DHOTI } from './in_dhoti.js';
import { SHERWANI } from './in_sherwani.js';
import { COLLEGIAN } from './in_collegian.js';
import { KURTI } from './in_kurti.js';
import { UNCLE } from './in_uncle.js';
import { CRICKET_KID, CRICKET_BATTER } from './in_cricket.js';
import { TOPI, TOPI_BARE } from './in_topi.js';
import { HIMACHALI, HIMACHALI_BARE } from './in_himachali.js';
import { FARMER, FARMER_BARE } from './in_farmer.js';
import { GHAGRA } from './in_ghagra.js';
import { RIDER } from './in_rider.js';
import { BANIAN_UNCLE } from './in_banian_uncle.js';
import { NIGHTIE_AUNTY } from './in_nightie_aunty.js';
import { HOODIE_GIRL } from './in_hoodie_girl.js';
import { BARBER } from './in_barber.js';
import { HALWAI } from './in_halwai.js';
import { JUGAADU } from './in_jugaadu.js';
import { SABZI_DIDI } from './in_sabzi_didi.js';
import { WARD_HERO } from './in_ward_hero.js';
import { WARD_ELDER } from './in_ward_elder.js';
import { WARD_PATIENT } from './in_ward_patient.js';
import { WARD_PATIENT2 } from './in_ward_patient2.js';
import { WARD_BOY } from './in_ward_boy.js';
import { WARD_NURSE } from './in_ward_nurse.js';
export { exOf };
export const CAST_IN = { kurta: KURTA, saree: SAREE, police: POLICE, chaiwala: CHAIWALA, auto_driver: AUTO_DRIVER, dhoti: DHOTI, sherwani: SHERWANI, collegian: COLLEGIAN, kurti: KURTI, uncle: UNCLE, cricket_kid: CRICKET_KID, topi: TOPI, himachali: HIMACHALI, farmer: FARMER, ghagra: GHAGRA, rider: RIDER, banian_uncle: BANIAN_UNCLE, nightie_aunty: NIGHTIE_AUNTY, hoodie_girl: HOODIE_GIRL, barber: BARBER, halwai: HALWAI, jugaadu: JUGAADU, sabzi_didi: SABZI_DIDI, ward_hero: WARD_HERO, ward_elder: WARD_ELDER, ward_nurse: WARD_NURSE, ward_patient: WARD_PATIENT, ward_patient2: WARD_PATIENT2 };
export const CAST_OPEN = { ward_boy: WARD_BOY };   // built, not accepted by the director yet (proof/<id>/rounds.md): the test tools see them, a film does not use them
// other forms of the same person, one costume file each: the boy with the bat off his back (it is in his hands), the hat off (the hat itself is a hand prop, props/in_hats.js). Not characters of their own: no proof, no verdict.
export const FORMS = { cricket_batter: CRICKET_BATTER, topi_bare: TOPI_BARE, himachali_bare: HIMACHALI_BARE, farmer_bare: FARMER_BARE };
export const GROUPS = { traditional: ['kurta', 'saree', 'dhoti', 'sherwani', 'topi', 'himachali', 'ghagra'], work: ['police', 'chaiwala', 'auto_driver', 'farmer', 'rider'], casual: ['collegian', 'kurti', 'uncle', 'cricket_kid', 'banian_uncle', 'nightie_aunty', 'hoodie_girl'], bazaar: ['barber', 'halwai', 'jugaadu', 'sabzi_didi'], ward: ['ward_hero', 'ward_elder', 'ward_nurse', 'ward_patient', 'ward_patient2'] };
export default CAST_IN;
