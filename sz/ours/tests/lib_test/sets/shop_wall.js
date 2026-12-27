// shop_wall.js: for what hangs on a wall (a coat rail, a clock): the papered wall of lib/stage.js with its low sun. at = [x, y, 0] in metres: z 0 = the wall, the room is +Z, 0, 0 = the middle of the model's lower edge.
// The place is built round a box as large as a coat rail, before the model is there.
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), size = [.72, .15, .11];
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.set(0, size[1] / 2, size[2] / 2); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'wall' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  return { byOrigin: true, stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
