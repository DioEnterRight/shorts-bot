import {K, type Take, type Kick, type Whip, type Flash, type Props} from '../../engine/camera/takes_api';
import {SHOT_REAL as R} from './timeline';
import {FRAME, IDS} from './lineup';
export const PROPS: Props = {lineup: FRAME};
const one = IDS.length === 1;
export const TAKES: Take[] = [
  {name: 'intro', why: 'QA lineup, front 3/4', keys: [K(R.intro, 'prop:lineup', 'CU', 28, one ? 8 : 12, 40, {push: 1.0})]},
  {name: 'wave', why: 'QA lineup, low hero angle from the left', keys: [K(R.wave, 'prop:lineup', 'CU', -35, 4, 40, {push: 1.0})]},
];
export const KICKS: Kick[] = [];
export const WHIPS: Whip[] = [];
export const FLASHES: Flash[] = [];
