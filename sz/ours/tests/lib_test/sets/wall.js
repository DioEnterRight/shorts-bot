// wall.js: for a thing that HANGS ON A WALL (a calendar): the papered room of lib/stage.js, kind 'wall', the place such a model's own pictures are taken in.
// at = [0, 0, 0] is the model's own origin (the middle of its bottom edge, on the wall): the wall stands behind it at z 0, the floor about 1.3 m below, the room is +Z.
// The model stands by its own origin (byOrigin): it hangs, so nothing is under it.
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), size = [.42, .54, .012];
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.set(0, size[1] / 2, size[2] / 2); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'wall' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), byOrigin: true, light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
