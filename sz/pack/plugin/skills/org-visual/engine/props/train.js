// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/train.js: a CONSIST on a track: one ready engine (props/loco.js, props/rival_loco.js or any object with the same { group, dims, set }) plus n boxcars behind it,
// placed by a track function. Also track(), a straight demo track (rails, ties, optional ballast) that the train demos of the library share.
// Units: metres. Every vehicle's local frame: +X forward, +Y up, y = 0 = top of the rail, track centre z = 0.
//   const T = await build(ctx, { engine, CM, n = 12, seed = 1, gap = .06 })   → { engine, cars, length, set, show }
//       engine = a BUILT engine (its dims.front / dims.rear give the length); CM = a car module with build(ctx, { seed, parent, door }) → { group, dims: { L } } (props/car.js);
//       two prototype cars are built (seeds seed and seed + 7, so neighbouring cars differ), the others are deep clones sharing geometry and materials.
//   T.set({ x, frame, track = 0, wheel = null })   x = position of the engine's origin along the track; frame(x, track) → { position: Vector3 (world rail head), rotationZ (grade, rad) }
//       for a track that runs along +X in a vertical plane (a side-on line); default frame = straight level track along +X at z = 0, rail head y = L.RAIL_TOP.
//       Every car sits at its own x (cars do not bend on curves: use props/express.js chain() for curved track). wheel = driver angle (rad) → engine.set({ wheel }) and the car axles
//       ('car_axle' groups of props/car.js, same rule as car.set: they turn by the radius ratio .8 / .42).
//   T.show(on) hides or shows the whole consist. T.length = engine front → rear end of the last car (m). T.cars = [{ group, L, dims }].
//   track(ctx, { x0 = -20, x1 = 20, z = 0, y = L.RAIL_TOP, ballast = false, parent }) → THREE.Group: straight track along X (rail head at y; ties reach y − .30 = the ground for y = RAIL_TOP);
//       ballast = true adds a gravel bed (top .19 below the rail head) with sloped sides.
// demo(ctx): the big 2-8-0 of props/rival_loco.js with four boxcars on a straight track (world/showcase.js sheet). t = 0–3 sheet angles, 4–6 light strip (yard, grey, moon),
//   7 the consist from low at the rear (state yard).
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
const { THREE, G } = M;

export async function build(ctx, { engine, CM, n = 12, seed = 1, gap = .06 } = {}) {
  const cars = [], rear = engine.dims.rear, front = engine.dims.front;
  if (CM) { const proto = [await CM.build(ctx, { seed, parent: null }), await CM.build(ctx, { seed: seed + 7, parent: null, door: 0 })];
    for (const p of proto) if (p.group.parent) p.group.parent.remove(p.group);
    for (let i = 0; i < n; i++) { const p = proto[(i * 5 + seed) % 2], g = i < 2 ? proto[i].group : p.group.clone(true); ctx.scene.add(g);
      const ax = []; g.traverse(q => { if (q.name === 'car_axle') ax.push(q); }); cars.push({ group: g, L: p.dims.L, dims: p.dims, ax }); } }
  const offs = []; let o = rear - gap; for (const c of cars) { offs.push(o - c.L / 2); o -= c.L + gap; }
  const put = (g, f) => { g.position.copy(f.position); g.rotation.set(0, 0, f.rotationZ || 0); };
  const flat = x => ({ position: new THREE.Vector3(x, L.RAIL_TOP, 0), rotationZ: 0 });
  return { engine, cars, length: front - o,
    set({ x = 0, frame = flat, track = 0, wheel = null } = {}) {
      put(engine.group, frame(x, track)); if (wheel != null) engine.set?.({ wheel });
      cars.forEach((c, i) => { put(c.group, frame(x + offs[i], track)); if (wheel != null) for (const a of c.ax) a.rotation.z = -wheel * .8 / .42; }); },
    show(on) { engine.group.visible = on; for (const c of cars) c.group.visible = on; } };
}

// straight demo track along X: rails (head, web, foot), ties, optional ballast bed
export function track(ctx, { x0 = -20, x1 = 20, z = 0, y = L.RAIL_TOP, ballast = false, parent = null } = {}) {
  const g = new THREE.Group(), len = x1 - x0, xc = (x0 + x1) / 2, rails = [], ties = [];
  g.name = 'demo_track';
  for (const s of [-1, 1]) rails.push(G.rbox(len, .045, .07, .012).translate(xc, -.0225, s * .7525), G.rbox(len, .09, .022, .004).translate(xc, -.085, s * .7525), G.rbox(len, .022, .13, .006).translate(xc, -.139, s * .7525));
  g.add(G.mesh(G.merge(rails), M.steel(.3)));
  const n = Math.max(1, Math.floor(len / .55));
  for (let i = 0; i < n; i++) ties.push(new THREE.Matrix4().makeTranslation(x0 + (i + .5) * len / n, -.225, 0));
  const im = new THREE.InstancedMesh(G.rbox(.22, .15, 2.5, .015), M.timber('#3a2c22', { worn: .5 }), ties.length); ties.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; g.add(im);
  if (ballast) {   // gravel bed: flat top 3.4 m wide .19 below the rail head, sides sloping down to the ground (y − .30) and a little below it
    const gravel = M.memo('train_gravel', () => { const t = M.bake(256, (u, v) => { const a = M.pn(u, v, 40, 3), b = M.pn(u, v, 9, 7), c = M.mul(M.rgb('#7d756d'), .7 + a * .5 + b * .2); return [...c, a, .95]; }, { strength: 3, rep: [len / 4, 2] });
      return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughness: .95, metalness: 0 }); });
    const sh = new THREE.Shape(); sh.moveTo(-2.4, -.36); sh.lineTo(2.4, -.36); sh.lineTo(1.7, -.19); sh.lineTo(-1.7, -.19); sh.closePath();
    const bed = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x1, 0, 0);
    const m = new THREE.Mesh(bed, gravel); m.receiveShadow = true; g.add(m);
  }
  g.position.set(0, y, z); (parent || ctx.scene).add(g); return g;
}

// demo: the rival engine with four boxcars on a straight track
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), RV = await import('./rival_loco.js'), CM = await import('./car.js');
  const E = await RV.build(ctx); ctx.scene.add(E.group);
  const T = await build(ctx, { engine: E, CM, n: 4, seed: 3 });
  T.set({ x: 0, wheel: .7 });
  track(ctx, { x0: -T.length - 4, x1: E.dims.front + 6 });
  const box = new THREE.Box3(); for (const g of [E.group, ...T.cars.map(c => c.group)]) { g.updateMatrixWorld(true); box.expandByObject(g); }
  const c = box.getCenter(new THREE.Vector3());
  return showcase(ctx, E.group, { front: 'x', box, groundY: 0, fit: .9,
    views: [{ pos: [c.x - box.getSize(new THREE.Vector3()).x * .5 - 9, 1.4, 6.5], look: [c.x + 4, 2.2, 0], fov: 40, state: 'yard' }] });
}
