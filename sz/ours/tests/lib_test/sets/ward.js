// ward.js: indoors in India, for hospital and home things: our own ward room (lib/hi/sets/hospital_ward.js) in its morning light. at = [x, y, z] of the room: x -3..3, z -2.6..2.6, the floor is y 0.
// Two arrangements, chosen by at: y over .3 = on the ward table, drawn into the sun under the window (its top is y .742, middle x -.5, z -.9, 1.02 x 1.10 m); y 0 = on the floor, the left half of the room is then empty (x -2.8..1.2).
export async function build(ctx, f) {
  ctx.setRange(.03, 60); const { build: room, furnish, PLAN } = await import('../sets/hospital_ward.js'), { shadowAt } = await import('../lib/stage.js'), THREE = await import('three');
  const W = await room(ctx, { parent: ctx.scene }), high = f.at[1] > .3, take = (...k) => Object.fromEntries(k.map(q => [q, PLAN[q]]));
  ctx.defaultDome.visible = false; W.light('morning'); W.set({ open: Object.fromEntries(W.opens.map(o => [o.name, 0])), curtains: 0 });
  await furnish(ctx, W, high ? { ...take('bed3', 'locker2', 'clock', 'water'), table: ['ward_table', [-.5, 0, -.9], 0] } : take('bed3', 'clock', 'water', 'bin'));
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), light: c => { if (high) { shadowAt(ctx, [c.x, c.y, c.z], .75); ctx.sun.shadow.bias *= .2; ctx.sun.shadow.normalBias = .0004; } } };   // the ward's own sun; for a thing on the table the shadow map is drawn close, else a coin throws none
}
