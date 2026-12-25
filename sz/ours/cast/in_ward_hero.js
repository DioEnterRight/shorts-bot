// cast/in_ward_hero.js (Cons & Coins): WARD HERO, the auto-rickshaw driver of cast/in_auto.js who walks the ward in a borrowed doctor's coat [pack DRIVER_GREEN: slim].
// An open white coat over his own street clothes (the one strong trait): khaki shirt, red tee, blue spotted handkerchief at the neck, dark jeans; a stethoscope hung round the neck, two pens in the
// chest pocket, black slip-on shoes; swept-back hair with sunglasses pushed up, thin moustache, light stubble. Brown skin. No lettering, no badge.
import { AUTO_DRIVER } from './in_auto.js';
import { coat, chestPocket, stethoscope, LINEN, GAME } from './ward_kit.js';
const { costume: street } = AUTO_DRIVER;
export const WARD_HERO = { ...AUTO_DRIVER, name: 'ward_hero', base: LINEN.w, glove: { ...AUTO_DRIVER.glove, cuff: LINEN.w },
  costume(B) { street(B); coat(B); chestPocket(B); stethoscope(B); }, EX: { ...AUTO_DRIVER.EX, ...GAME } };
