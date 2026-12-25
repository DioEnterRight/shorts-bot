// props/steel_tongs.js (Cons & Coins, on the Segment Zero engine): the sweet seller's long steel tongs (chimta) alone, without the samosa: the same model as in props/samosa_tongs.js. 1.5x real size.
// Frame and grip as there: origin = the grip on the two arms, the tips toward +Z. demo(ctx): ?m=props/steel_tongs.
import { build as tongs } from './samosa_tongs.js';
import { loose } from './bazaar_bits.js';
export const build = ctx => { const K = tongs(ctx, { samosa: false }); K.group.name = 'steel tongs'; return K; };
export const demo = ctx => loose(ctx, build, { high: .7 });
