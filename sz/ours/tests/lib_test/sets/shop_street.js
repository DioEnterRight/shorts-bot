// shop_street.js: for a shop that is seen from its street and walked through: the street of lib/stage.js (pavement slabs, kerb, wet road, trees), the place the shop's own pictures are taken in.
// Built round the corner grocery's box (props/corner_grocery.js): at = [x, 0, z] of its frame, y 0 = the pavement, the street is +Z; use [0, 0, 0] and yaw 0.
// Light: outside the street's low sun; as soon as the camera is through the door the light of the room it is in (props/corner_grocery_inside.js sunIn), as in the shop's pictures.
export async function build(ctx, f) {
  ctx.setRange(.03, 1500); const THREE = await import('three'), { stage, shadowAt } = await import('../lib/stage.js'), { sunIn } = await import('../props/corner_grocery_inside.js'), { DIM } = await import('../props/corner_grocery_dims.js');
  const lo = [-5.12, 0, -12.47], hi = [4.07, 4.9, 1.4], stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...hi.map((v, i) => v - lo[i])), new THREE.MeshBasicMaterial()); box.position.set(...hi.map((v, i) => (v + lo[i]) / 2)); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'street', sun: [-.34, .46, .82] }), P = S.place; ctx.scene.remove(stand); box.geometry.dispose(); ctx.defaultDome.visible = false; P.on(true); P.sky.U.uSeed.value = 7.4;
  const street = () => { ctx.setState(P.state, false, true); if (mid) shadowAt(ctx, mid, P.half, { deep: P.deep }); P.inside(false); }; let mid = null, room = null, sun = null; street();
  // which room the camera is in
  const where = () => { const p = ctx.camera.position, x = p.x - f.at[0], z = p.z - f.at[2]; return Math.abs(x) > DIM.X || z > DIM.DOOR_Z || z < -DIM.D ? null : z > DIM.PART ? 'sales floor' : 'stock room'; };
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => { mid = [c.x, c.y, c.z]; street(); },
    update(t) { const r = where(); if (r !== room) { room = r; if (r && !sun) { const g = ctx.scene.getObjectByName('corner grocery'); if (g) sun = sunIn(ctx, { group: g }); } sun?.(r); if (r) P.inside(true); else street(); } P.tick?.(t); } };
}
