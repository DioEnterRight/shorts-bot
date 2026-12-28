// props/carrom_coin_black.js (Cons & Coins): black carrom coin (31 mm). A thing of carrom_board, the same shape and surface (carrom_board.js piece()). Origin: the middle of its bottom face.
import { spare, show } from './carrom_piece.js';
export const build = (ctx, o = {}) => spare(ctx, 'black', o);
export const demo = ctx => show(ctx, 'black');
