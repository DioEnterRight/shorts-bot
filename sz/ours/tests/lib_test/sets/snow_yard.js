// snow_yard.js: a clearing in a snowy spruce wood under a low winter sun (sz/ours/lib/snow_yard.js) for what stands in snow. at = [x, height over the ground, z]; the ground is level (y 0) to 7.2 m round
// 0, 0, 0; the sun is 14 degrees high in the direction (-.92, +.40): turn the model so that the side to be seen faces it. f.sky = another winter state (winter_day, winter_dusk).
import * as THREE from 'three';
export async function build(ctx, f = {}) {
  const Y = await (await import('../lib/snow_yard.js')).snowYard(ctx, { flat: 7.2, state: f.sky || 'winter_gold' });
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, Y.ground(x, z) + y, z) }), light: (c, half) => Y.light([c.x, c.z], Math.max(9, half * 1.5)), update: t => Y.update(t), ground: (x, z) => Y.ground(x, z) };
}
