// props/corner_grocery_front.js: the outside of the corner grocery (first stand-in: plain brick skins; the real front follows).
import { DIM } from './corner_grocery_dims.js';
const { X, D, C, TOP } = DIM;
export async function front(ctx, K) {
  const S = K.surfaces; for (const s of [-1, 1]) K.put('brick side walls', S.brick, K.span(s * (X + .08), s * (X + .2), 0, TOP, -D, 0, .01));
  K.put('roof', S.tar, K.span(-X - .08, X + .08, C + .2, C + .34, -D + .12, -.2));
}
