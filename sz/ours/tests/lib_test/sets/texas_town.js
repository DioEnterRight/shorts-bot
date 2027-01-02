// texas_town.js: for a railroad's wooden depot of the 1890s: the packed dirt round it (sets/crush_depot.js dirt()) under the golden late sun of the film it was built for (state town_gold, sets/town_kit.js).
// at = [x, 0, z] of the building's own frame; use [0, 0, 0] and yaw 45.84 (its FRAME.yaw, -.8 rad): the sun then rakes the front from the left and falls in through the ticket window.
export async function build(ctx) {
  ctx.setRange(.05, 4000); const THREE = await import('three'), { townSky } = await import('../sets/town_kit.js'), { dirt, FRAME } = await import('../sets/crush_depot.js');
  await townSky(ctx, ['town_gold']); ctx.scene.add(new THREE.HemisphereLight('#fff1dc', '#d9a878', .55));
  const earth = new THREE.Group(); earth.name = 'town ground'; earth.add(dirt()); earth.position.y = .035; earth.rotation.y = -FRAME.yaw; ctx.scene.add(earth);
  // what stands round it: a line of telegraph poles past the platform and a post-and-rail fence behind (4 m clear of the building all round)
  const M = await import('../kit/mat.js'), { G } = M, wood = M.wood({ col: '#5a4636', boards: 1, tile: 2.5, worn: .5, seed: 4 }), wire = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: .6, metalness: .6 }), add = (n, g, m) => { const q = new THREE.Mesh(g, m); q.name = n; q.castShadow = q.receiveShadow = true; earth.add(q); };
  const pole = [], line = [], rail = []; for (let i = -4; i <= 4; i++) { const z = 6 + i * 24, x = -14; pole.push(new THREE.CylinderGeometry(.09, .13, 7.6, 10).translate(x, 3.7, z), G.rbox(1.7, .1, .1, .012).translate(x, 6.9, z)); if (i < 4) for (const dx of [-.7, .7]) line.push(G.tube([[x + dx, 6.98, z], [x + dx, 6.6, z + 12], [x + dx, 6.98, z + 24]], .008, 4)); }
  for (let i = -14; i <= 14; i++) { const z = i * 2.6, x = 19; rail.push(G.rbox(.13, 1.5, .13, .015).translate(x, .62, z)); if (i < 14) for (const y of [.55, 1.05]) rail.push(G.rbox(.045, .13, 2.6, .01).translate(x - .08, y, z + 1.3)); }
  add('telegraph poles', G.boxUV(G.merge(pole)), wood); add('telegraph wires', G.merge(line), wire); add('fence', G.boxUV(G.merge(rail)), wood);
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), ground: () => 0, light: c => ctx.setShadow({ cx: c.x, cz: c.z, half: 14, dist: 90 }) };
}
