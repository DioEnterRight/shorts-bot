// texas_town.js: for a railroad's wooden depot of the 1890s: the packed dirt round it (sets/crush_depot.js dirt()) under the golden late sun of the film it was built for (state town_gold, sets/town_kit.js).
// at = [x, 0, z] of the building's own frame; use [0, 0, 0] and yaw 45.84 (its FRAME.yaw, -.8 rad): the sun then rakes the front from the left and falls in through the ticket window.
export async function build(ctx) {
  ctx.setRange(.05, 4000); const THREE = await import('three'), { townSky } = await import('../sets/town_kit.js'), { dirt, FRAME } = await import('../sets/crush_depot.js');
  await townSky(ctx, ['town_gold']); ctx.scene.add(new THREE.HemisphereLight('#fff1dc', '#d9a878', .55));
  const earth = new THREE.Group(); earth.name = 'town ground'; earth.add(dirt()); earth.position.y = .035; earth.rotation.y = -FRAME.yaw; ctx.scene.add(earth);
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), ground: () => 0, light: c => ctx.setShadow({ cx: c.x, cz: c.z, half: 14, dist: 90 }) };
}
