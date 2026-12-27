// clock_wall.js: for a tall wall piece whose origin is not its lower edge (the long-drop school clock: its origin is the middle of its dial): the papered wall of lib/stage.js with its low sun, as shop_wall.js, built
// round a box as large as the clock, so that the wainscot and its cap rail stay under the drop. Under the drop stands a clock shelf of the cap rail's own wood on two brackets, 3 cm below the lowest point: the clock
// has something to rest its case over, and a film's ray from its foot meets it. at = [x, y, 0] in metres: z 0 = the wall, the room is +Z, at = the model's origin (the dial's middle).
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const THREE = await import('three'), M = await import('../kit/mat.js'), { stage, shadowAt } = await import('../lib/stage.js'), size = [.45, .813, .14], middle = .2222 - size[1] / 2;
  const stand = new THREE.Group(), box = new THREE.Mesh(new THREE.BoxGeometry(...size), new THREE.MeshBasicMaterial()); box.position.set(0, middle, size[2] / 2); stand.add(box); stand.position.set(...f.at); ctx.scene.add(stand);
  const S = await stage(ctx, { group: stand }, { kind: 'wall' }); ctx.scene.remove(stand); box.geometry.dispose(); ctx.setState(S.place.state, false, true); ctx.defaultDome.visible = false;
  // the paint of the wainscot's cap rail, taken from the room itself
  let rail = null; ctx.scene.traverse(q => { if (!rail && q.isMesh && q.material.vertexColors && q.material.color?.getHexString() === '4a352a') rail = q.material; });
  if (!rail) throw new Error('clock_wall: the cap rail of the room was not found');
  // a deep shelf: with a door open the clock's middle stands out into the room, and what is below that middle must carry it
  const top = f.at[1] - .5908 - .03, shelf = new THREE.Group(); shelf.name = 'clock shelf'; ctx.scene.add(shelf);
  const put = geo => { if (geo.index) geo = geo.toNonIndexed(); M.G.boxUV(geo); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count * 3).fill(1), 3)); const m = new THREE.Mesh(geo, rail); m.name = 'clock shelf'; m.castShadow = m.receiveShadow = true; shelf.add(m); };
  put(M.G.rbox(.62, .026, .38, .004, 2).translate(f.at[0], top - .013, .19));
  for (const s of [-1, 1]) {   // a small bracket: flat against the wall and under the board, its free edge hollowed
    const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(.118, 0); p.lineTo(.118, -.010); p.quadraticCurveTo(.030, -.016, .016, -.062); p.lineTo(0, -.062); p.closePath();
    put(new THREE.ExtrudeGeometry(p, { depth: .018, bevelEnabled: true, bevelThickness: .002, bevelSize: .002, bevelOffset: -.002, bevelSegments: 2, curveSegments: 24 }).rotateY(-Math.PI / 2).scale(1.3, 2.3, 2.5).translate(f.at[0] + s * .21 + .012, top - .026, 0));
  }
  return { byOrigin: true, stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => shadowAt(ctx, [c.x, c.y, c.z], S.place.half) };
}
