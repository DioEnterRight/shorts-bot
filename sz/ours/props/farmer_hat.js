// props/farmer_hat.js (Cons & Coins): one hat of props/in_hats.js as a prop of its own, for a film or tests/cast_fixture (?prop=farmer_hat).
import { carried, farmerHat } from './in_hats.js';
export const build = carried(farmerHat, -.004);
