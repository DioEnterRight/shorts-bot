// street.js: a town street for road vehicles and street things: the pack's town square with its asphalt crossroads (sets/town_square.js, sets/town_crossing.js, as they stand before the change).
// at = [x, y, z] in world metres: the crossing's middle is 0, 0, the road y 0, the main street runs along x, the side street along z, the houses of the square stand at 25 m.
export async function build(ctx) {
  ctx.setRange(.03, 4000); const { townSky } = await import('../sets/town_kit.js'); await townSky(ctx, ['town_mid']);
  const town = await (await import('../sets/town_square.js')).build(ctx), road = await (await import('../sets/town_crossing.js')).build(ctx);
  const THREE = await import('three');
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), ground: () => 0, light: (c, half) => ctx.setShadow({ cx: c.x, cz: c.z, half: Math.max(12, half) }), update(t) { town.set({ curbs: 0, t }); road.set({ lines: 0, curbs: 0, brick: 0, island: 0, fount: 0, furn: 0, t }); } };
}
