// props/carrom_striker.js (Cons & Coins): carrom striker (cream acrylic with rings and a star, 41 mm). A thing of carrom_board, the same shape and surface (carrom_board.js piece()). Origin: the middle of its bottom face.
import { spare, show } from './carrom_piece.js';
export const build = (ctx, o = {}) => spare(ctx, 'striker', o);
export const demo = ctx => show(ctx, 'striker');
