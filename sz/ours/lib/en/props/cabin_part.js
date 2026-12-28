// props/cabin_part.js (Cons & Coins, on the Segment Zero engine): every loose or working thing of the log cabin on its own. No shape is made here: a thing is taken out of cabin.js, so a change there is a change here.
//   import { build } from './props/cabin_oil_lamp.js';   one small module per thing (written by sz/ours/tools/spares.mjs from the table PARTS below); or part(ctx, 'oil_lamp', { parent })
//   → { group, dims, anchors { middle, top }, set, opens, sections, fixed, drawn, grips, walk }    metres, real size, y = 0 under it, x = z = 0 in its middle; how the table is read: lib/spare_kit.js
import { spares } from '../lib/spare_kit.js';
const PI = Math.PI, one = (what, kind, name, more = {}) => ({ what, kind, from: 'cabin', take: [name], ...more });
// what works in the cabin and is a loose leaf here, off its pintles
const LOOSE = 'a loose leaf, taken off its frame: it is moved whole', LEAF = Object.fromEntries(['front door', 'door ledge', 'door hinge', 'door brace', 'door pull', 'front shutter a', 'shutter', 'shutter ledge', 'shutter batten', 'shutter hinge', 'shutter pull'].map(n => [n, LOOSE]));
const sources = { cabin: async (ctx, o) => { const K = await (await import('./cabin.js')).build(ctx, { ...o, snow: false, room: 1 }); const soft = new Set(); K.group.traverse(m => { if (!m.isMesh || !m.material?.isMeshStandardMaterial || soft.has(m.material)) return;
    // alone in the full sun: no white mirror on tin and enamel, and the zinc's crystals no deeper than a breath
    const zinc = /^(water pail|lantern)/.test(m.name) && m.material.metalness > .1, shiny = /^(coffee pot|tin box|candlestick|wash basin|tin mug|tin plate|bowl|plate)/.test(m.name); if (!zinc && !shiny) return; soft.add(m.material);
    if (shiny) { m.material.roughness = Math.max(m.material.roughness, 1); m.material.envMapIntensity *= .5; } if (zinc) { m.material.normalScale?.multiplyScalar(.15); m.material.bumpScale *= .15; } });
  return { ...K, fixed: { ...K.fixed, ...LEAF } }; } };
const many = (id, n, f) => Object.fromEntries(Array.from({ length: n }, (_, i) => [`${id}_${i + 1}`, f(i + 1)]));
export const PARTS = {
  chair: one('plain wooden kitchen chair', 'chair', 'chair'),
  coffee_pot: one('blue enamel coffee pot', 'coffee pot', 'coffee pot'), tin_mug: one('white enamel mug with coffee', 'mug', 'tin mug'), tin_plate: one('white enamel plate', 'plate', 'tin plate'), bread: one('loaf of bread', 'food', 'bread'),
  oil_lamp: one('glass oil lamp with a chimney; it can be lit', 'lamp', 'oil lamp', { lamp: 'light' }), lantern: one('hurricane lantern; it can be lit', 'lantern', 'lantern', { lamp: 'light' }), candlestick: one('enamel candlestick with a candle', 'candlestick', 'candlestick'),
  log_book: one('open patrol log book, unwritten', 'book', 'log book'), pencil: one('pencil', 'pencil', 'pencil'), ...many('book', 4, i => one('cloth-bound book without a title', 'book', `book ${i}`)),
  pillow: one('ticking pillow', 'pillow', 'pillow'), folded_blanket: one('folded red wool blanket', 'blanket', 'folded blanket'), rag_rug: one('woven rag rug', 'rug', 'rag rug'), ...many('boot', 2, i => one(`winter boot with rubber foot and leather leg, ${i === 1 ? 'one' : 'the other'} of a pair`, 'boot', `boot ${i}`)),
  ...many('tin', 6, i => one('food tin with a printed fruit label, no words', 'tin', `tin ${i}`)), ...many('jar', 3, i => one('glass jar of dried food with a tin lid', 'jar', `jar ${i}`)), flour_sack: one('tied cloth sack of flour, plain', 'sack', 'flour sack'),
  ...many('bowl', 3, i => one('enamel bowl', 'bowl', `bowl ${i}`)), ...many('plate', 4, i => one('enamel plate', 'plate', `plate ${i}`)), stone_jug: one('stoneware jug', 'jug', 'stone jug'), wash_basin: one('enamel wash basin', 'basin', 'wash basin'), tin_box: one('green tin box, closed', 'box', 'tin box'),
  water_pail: one('galvanized pail of water with a bail handle', 'pail', 'water pail'), split_log: one('split piece of firewood', 'firewood', 'split log'), axe: one('axe', 'axe', 'axe'), snow_shovel: one('snow shovel', 'shovel', 'snow shovel'), ...many('snowshoe', 2, i => one('ash and rawhide snowshoe', 'snowshoe', `snowshoe ${i}`, { ry: PI / 2 })),
  front_door: one('plank door with ledges, brace, strap hinges and a thumb latch', 'door', 'front door', { opens: ['door latch'] }), window_shutter: one('green plank window shutter with strap hinges', 'shutter', 'front shutter a'),
};
export const { part, show, build, demo } = spares({ from: 'cabin', title: 'cabin things', sources, PARTS });
