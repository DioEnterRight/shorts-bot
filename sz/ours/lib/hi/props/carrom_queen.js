// props/carrom_queen.js (Cons & Coins): red queen of the carrom board (31 mm). A thing of carrom_board, the same shape and surface (carrom_board.js piece()). Origin: the middle of its bottom face.
import { spare, show } from './carrom_piece.js';
export const build = (ctx, o = {}) => spare(ctx, 'queen', o);
export const demo = ctx => show(ctx, 'queen');
