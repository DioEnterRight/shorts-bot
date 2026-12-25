// ward.js: indoors in India, for hospital and home things: our own ward room (lib/hi/sets/hospital_ward.js) in its morning light. at = [x, y, z] of the room: x -3..3, z -2.6..2.6, the floor is y 0.
// Two arrangements, chosen by at: y over .3 = on the ward table (its top is y .742, middle x -.62, z .62, 1.02 x 1.10 m); y 0 = on the floor, the left half of the room is then empty (x -2.8..1.2).
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const { build: room, furnish, PLAN } = await import('../sets/hospital_ward.js'), THREE = await import('three');
  const W = await room(ctx, { parent: ctx.scene }), high = f.at[1] > .3, take = (...k) => Object.fromEntries(k.map(q => [q, PLAN[q]]));
  ctx.defaultDome.visible = false; W.light('morning'); W.set({ open: Object.fromEntries(W.opens.map(o => [o.name, 0])), curtains: 0 });
  await furnish(ctx, W, high ? take('table', 'bed3', 'locker2', 'clock', 'water') : take('bed3', 'clock', 'water', 'bin'));
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light() {} };   // the ward's own sun and shadow window
}
