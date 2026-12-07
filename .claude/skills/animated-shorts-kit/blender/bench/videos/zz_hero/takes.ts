import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {SHOT_REAL as R} from './timeline';
import PLACES from '../../../../library/environments/places.json';
const P0 = ((PLACES as any)[process.env.REMOTION_ZZ_PLACE || 'reel_rail_yard'].p) as number[];
export const PROPS: Props = {loco: [[5004.0, 2.0, -4], [1.7, 1.0, 1.0]], yard: [[P0[0], 1.5, P0[2] - 4], [10, 2, 3]]};
export const TAKES: Take[] = [
  {name: 'intro', why: 'r1: low 3/4 hero on the engine', keys: [K(R.intro, 'prop:loco', 'CU', 26, 6, 40, {push: 1.0})]},
  {name: 'wave', why: 'wide yard', keys: [K(R.wave, 'prop:yard', 'WS', -20, 14, 40, {push: 1.0})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
