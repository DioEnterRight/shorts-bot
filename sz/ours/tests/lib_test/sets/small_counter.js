// small_counter.js: for a small thing seen close (a domino, a wallet, a rule): the oiled wooden counter of lib/stage.js in its shop room, low sun through the barred window, shelves and crates behind.
// The same place the model's own pictures are taken in. at = [x, 0, z] in metres: y 0 = the counter's top (the floor is .94 m lower), 0, 0 = its middle; the clerk's room is +Z, 5 m wide; the window wall stands 2.6 m behind (-Z).
// As shop_counter.js, but built round a small box: the shadow map lies close, else a thing of a few centimetres throws none.
export async function build(ctx, f) {
  ctx.setRange(.01, 60); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), size = [.24, .09, .16];
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.y = size[1] / 2; stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'counter' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
