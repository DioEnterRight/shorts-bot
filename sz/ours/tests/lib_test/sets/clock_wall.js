// clock_wall.js: for a tall wall piece whose origin is not its lower edge (the long-drop school clock: its origin is the middle of its dial): the papered wall of lib/stage.js with its low sun, as shop_wall.js, built
// round a box as large as the clock, so that the wainscot and its cap rail stay under the drop. at = [x, y, 0] in metres: z 0 = the wall, the room is +Z, at = the model's origin (the dial's middle).
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), size = [.45, .813, .14], middle = .2222 - size[1] / 2;
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.set(0, middle, size[2] / 2); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'wall' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  return { byOrigin: true, stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
