// props/tape_ball.js (Cons & Coins, on the Segment Zero engine): the street-cricket ball alone, a tennis ball wound with red tape, the yellow felt between the turns (built in props/cricket_bat.js).
// Frame: metres, Y up, origin = its middle, radius .041 (1.2x real size). build(ctx) → { group, r, grips, opens, set }. demo(ctx): ?m=props/tape_ball.
import { ball } from './cricket_bat.js';
import { loose } from './bazaar_bits.js';
export function build(ctx, o) { const K = { ...ball(ctx, o), grips: [{ kind: 'round', name: 'ball', at: [0, 0, 0] }], opens: [], set() { return K; } }; return K; }
export const demo = ctx => loose(ctx, build);
