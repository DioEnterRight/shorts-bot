// shop_floor.js: for a large thing that stands indoors on its own feet (an auction clock, a machine): the shop room of lib/stage.js with its board floor, low sun through the barred window.
// The same place the model's own pictures are taken in. at = [x, 0, z] in metres: y 0 = the floor, 0, 0 = the middle of the thing. The place is built round a box of a man's reach, before the model is there, with 1.4 m of free floor behind it: its back is seen too.
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), size = [1.66, 2.53, 2.10];
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.set(0, size[1] / 2, -.71); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'floor' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
