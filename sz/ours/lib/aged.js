// lib/aged.js: surfaces with age on them, taken by name (brass, oak, marble …). See the API below; every material reads the vertex attribute aAge = [ao, edge].
//   const S = await surfaces(ctx);  S.brass, S.oak …;  S.paint('#7a2f25', { wear: .4, gloss: .6 });  S.paint_wood('#2f4a3c', { wear: .4 });  S.relief(S.brass, texture)
// First plain version (all names work); the finished surfaces replace it under the same names.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as ML from '../materials/lib.js';

export async function surfaces(ctx) {
  const m = (color, roughness, metalness = 0, env = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: env }), glass = (col, opacity) => ML.glass_clear(ctx, { col, opacity });
  const S = {
    brass: m('#c9a468', .26, 1, 1.3), satin: m('#b8996a', .42, 1, 1.2), nickel: m('#c4c1ba', .22, 1, 1.25), copper: m('#b87350', .3, 1, 1.25), steel: m('#b4b7bb', .34, 1, 1.2), blued: m('#2b303a', .34, .9, 1.2),
    iron: m('#3a3a3c', .55, .75), cast_iron: ML.cast_metal(), rusty_iron: M.rust(), galvanized: ML.galvanized(),
    oak: ML.fine_grain_wood({ col: '#a07a52' }), oak_dark: ML.fine_grain_wood({ col: '#6b4a30' }), walnut: ML.fine_grain_wood({ col: '#553a29' }), pine_raw: ML.fine_grain_wood({ col: '#c2a47c', rough: .8 }), timber_weathered: ML.weathered_wood(),
    marble: m('#d9d5cd', .22), enamel_white: M.paint('#e9e6de', { deep: 1 }), enamel_black: M.paint('#141416', { deep: 1 }), celluloid: m('#e2d6b8', .3), rubber: m('#1d1c1c', .85), leather: m('#6a4229', .55), cotton: ML.cloth({ col: '#d8d0c0' }),
    kraft: m('#a98b66', .9), paper: m('#e6dfd0', .92), brick: ML.brick(), plaster: ML.plaster(), pressed_tin: m('#d8d3c8', .5), lino_check: m('#8a8578', .4), concrete: ML.concrete(), stone: ML.granite(), tar: ML.asphalt(),
    glass: glass('#cfe3e6', .14), glass_old: glass('#c6d6cc', .2), slot: m('#0b0a0a', .95, 0, .2), notes: m('#8f9a80', .9),
    tile_floor: m('#4a5a50', .3), asphalt_wet: ML.asphalt({ col: '#4a4b50' }), pavement: ML.paving_tiles(), foliage: m('#4f6b3c', .7), clay: m('#a5684a', .85),
  };
  S.paint = (hex, { gloss = .6 } = {}) => M.paint(hex, { deep: .85, rough: .7 - gloss * .5, coat: gloss });
  S.paint_wood = (hex, { wear = .3 } = {}) => M.wood({ col: '#a98a63', painted: 1 - wear * .5, paintCol: hex, boards: 2, gap: .002, tile: 1.2 });
  S.relief = (base, texture) => { const c = base.clone(); c.normalMap = texture; return c; };
  return S;
}
