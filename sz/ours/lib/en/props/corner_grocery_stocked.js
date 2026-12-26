// props/corner_grocery_stocked.js: the corner grocery as a film uses it: corner_grocery.js with its goods and machines (furnish, corner_grocery_goods.js). For the pictures and checks of the full shop.
//   import { build } from './props/corner_grocery_stocked.js';   the same arguments and the same answer as corner_grocery.js
import { build as bare, furnish, shown } from './corner_grocery.js';
export const build = async (ctx, o) => furnish(ctx, await bare(ctx, o));
export const demo = ctx => shown(ctx, true);
