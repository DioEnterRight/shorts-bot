// courtyard.js: for a whole room of ours (a ward, a shop's back room) that is walked from inside: a hospital courtyard with beaten earth, a low lime-washed wall, trees behind it, and indoor light: the sun comes in
// through the room's own windows from -Z, the rest is the soft light of a room. at = [x, y, z] in metres, 0, 0, 0 = the middle; the ground is y 0. Leave 3 m free on the window side (-Z).
export async function build(ctx, f) {
  ctx.setRange(.03, 120); const THREE = await import('three'), { surfaces } = await import('../lib/aged.js'), { roomLight, shadowAt, treesBehind } = await import('../lib/stage.js'), S = await surfaces(ctx), g = new THREE.Group(); g.name = 'courtyard'; ctx.scene.add(g); ctx.defaultDome.visible = false;
  const add = (name, w, h, d, x, y, z, m) => { const q = new THREE.BoxGeometry(w, h, d, Math.ceil(w), 1, Math.ceil(d)); q.translate(x, y, z); const p = q.attributes.position, n = q.attributes.normal, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, Math.abs(n.getX(i)) > .5 ? p.getZ(i) : p.getX(i), Math.abs(n.getY(i)) > .5 ? p.getZ(i) : p.getY(i)); const o = new THREE.Mesh(q, m); o.name = name; o.receiveShadow = o.castShadow = true; g.add(o); return o; };
  const lime = S.plaster.clone(); lime.color.set('#d9cfb4'); const earth = S.concrete.clone(); earth.color.set('#b08d62'); const [x0, , z0] = f.at;
  add('courtyard ground', 40, .2, 40, x0, -.1, z0, earth); add('courtyard wall', 24, 1.5, .22, x0, .75, z0 - 6.3, lime); add('wall coping', 24, .07, .34, x0, 1.53, z0 - 6.3, S.stone);
  treesBehind(ctx, { at: [x0, 3.2, z0 - 8.4], w: 22, h: 8.6, bright: 1.8, blur: 4, horizon: .18, seed: 4, parent: g });
  const n = roomLight(ctx, { size: 3, sun: [-.42, .50, -.76], name: 'courtyard_room' }); ctx.setState(n, false, true); const soft = new THREE.HemisphereLight('#e6eef0', '#d8cdb6', .55); g.add(soft);
  return { stand: (x, y, z) => ({ p: new THREE.Vector3(x, y, z) }), ground: () => 0, light: c => shadowAt(ctx, [c.x, c.y - .5, c.z], 5.5, { deep: 4 }) };
}
