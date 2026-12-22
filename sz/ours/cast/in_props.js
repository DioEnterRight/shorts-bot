// cast/in_props.js (Cons & Coins, on the Segment Zero engine): small things people in India carry in one hand, for the cast of cast/cast_in.js. Copied in build and frame from
// props/br_handlamp.js (our library lamp): metres, Y up, origin = the top of the handle (the grip), the handle a part named 'handle', its arch across the closed fist.
// Held props are 1.3-1.5 x real size (SZ rule). No lettering, no brands. lib/staging.js track grip 'handle'.
//   IN_PROPS.tiffin(ctx)   three-tier steel lunch carrier (dabba) with side clamps        real .14 m across, .30 m tall
//   IN_PROPS.kettle(ctx)   dented aluminium tea kettle with a spout and a bail            real .20 m across, .26 m tall
//   IN_PROPS.chai_rack(ctx) wire carrier with six small glasses of tea                    real .25 m long, .24 m tall
//   IN_PROPS.jhola(ctx)    cotton shoulder bag carried by its straps, block-print band    real .34 m wide, .55 m with straps
// Each returns { group, grips, opens, set }. set({ open: k }) or set({ open: { name: k } }), 0 shut .. 1 open, a pure function of what was asked so far; a part that is in
// the way of another opens with it (the carrying handle swings aside before a lid or a tier lifts). Proof: sz/ours/cast/proof/props/.
import * as M from '../kit/mat.js';
const { THREE, G } = M, PI = Math.PI;
const steel = (c = '#b9bec4', r = .34) => new THREE.MeshStandardMaterial({ color: c, metalness: .85, roughness: r, envMapIntensity: 1.15 });
const frame = (name, top, scale) => { const group = new THREE.Group(), inner = new THREE.Group(); group.name = name; inner.scale.setScalar(scale); inner.position.y = -top * scale; inner.rotation.y = PI / 2; group.add(inner);
  const add = (geo, mat, n, par = inner) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; if (n) m.name = n; if (par.userData.at) m.position.copy(par.userData.at).negate(); par.add(m); return m; };
  // a moving part: a group of its own with its origin at the pivot; what is added to it keeps the prop's own coordinates
  const part = (n, at = [0, 0, 0], par = inner) => { const g = new THREE.Group(); g.name = n; g.userData.at = new THREE.Vector3(...at); g.position.copy(g.userData.at); if (par.userData.at) g.position.sub(par.userData.at); g.userData.rest = g.position.clone(); par.add(g); return g; };
  const opens = [], asked = {}, run = {}, F = { group, add, part, opens, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }] };
  const open = (o, f) => { asked[o.name] = 0; run[o.name] = f; opens.push({ part: o.name, source: 'A', set: k => F.set({ open: { [o.name]: k } }), ...o }); };
  F.open = open;
  F.slide = (g, d, needs) => open({ name: g.name, kind: 'slide', motion: 'lift', axis: [0, 1, 0], limits: { m: [0, +(d * scale).toFixed(4)] }, needs }, k => { g.position.y = g.userData.rest.y + d * k; });
  // axis is the part's own: x = the line through the two ears of a bail (world -z), z = a catch flipping out sideways (world x)
  F.turn = (g, ax, deg, needs, motion = 'swing') => open({ name: g.name, kind: 'turn', at: 'end', motion, axis: ax === 'x' ? [0, 0, -1] : [1, 0, 0], limits: { deg: [0, Math.abs(deg)] }, needs }, k => { g.rotation[ax] = deg * PI / 180 * k; });
  F.set = (p = {}) => { if (p.open != null) for (const [n, k] of typeof p.open === 'number' ? opens.map(o => [o.name, p.open]) : Object.entries(p.open)) { if (!run[n]) throw new Error(`${name}: nothing named '${n}' opens`); asked[n] = Math.min(1, Math.max(0, +k)); }
    const eff = { ...asked }; for (const o of opens) for (const n of o.needs || []) eff[n] = Math.max(eff[n], Math.min(1, asked[o.name] * 3));
    for (const n in run) run[n](eff[n]); return F; };
  return F; };
// a flat strap arched over the top from x = -r to r, its foot at height y0, its top at y0 + h (the grip); w = strap width along the fist
const arch = (r, y0, h, t = .0034, w = 2.4) => new THREE.TorusGeometry(r, t, 8, 32, PI).scale(1, h / r, w).translate(0, y0, 0);

function tiffin() {
  const top = .30, F = frame('tiffin', top, 1.4), s = steel('#9aa0a7', .5), d = steel('#777d84', .5), R = .07;
  const food = c => new THREE.MeshStandardMaterial({ color: c, roughness: .85 });
  const tier = (y, par, mat, bit) => { F.add(G.lathe([[0, y], [R - .006, y], [R, y + .006], [R, y + .056], [R + .003, y + .059], [R + .003, y + .064], [R - .001, y + .066], [R - .0075, y + .0655], [R - .0075, y + .01], [R - .012, y + .005], [0, y + .005]], 44), s, null, par); F.add(new THREE.TorusGeometry(R + .0012, .0016, 6, 44).rotateX(PI / 2).translate(0, y + .03, 0), d, null, par);
    F.add(G.lathe([[0, y + .012], [R - .0077, y + .012], [R - .0077, y + .038], [.04, y + .045], [0, y + .048]], 32), mat, null, par);                 // the food in the tier, with a few pieces on it
    const bm = food(bit); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .012 + .0052 * i; F.add(new THREE.SphereGeometry(.0065, 8, 6).scale(1, .55, 1).translate(Math.cos(a) * r, y + .047 - .0001 * i * i, Math.sin(a) * r), bm, null, par); } };
  const t2 = F.part('tier 2', [0, .066, 0]), t3 = F.part('tier 3', [0, .132, 0], t2), lid = F.part('lid', [0, .19, 0], t3);   // each sits on the one below, so what is above rises with it
  tier(0, undefined, food('#d9a520'), '#8a5a12'); tier(.066, t2, food('#4f7a2a'), '#c8561e'); tier(.132, t3, food('#efe9da'), '#f8f4ea');
  F.add(G.lathe([[0, .202], [R - .012, .198], [R - .006, .19], [R + .004, .19], [R + .004, .196], [R, .2], [.05, .209], [.02, .2155], [0, .216]], 44), s, null, lid);   // domed lid, hollow under it
  F.add(G.lathe([[0, .214], [.005, .214], [.005, .219], [.0095, .226], [.008, .231], [0, .232]], 18), d, null, lid);                                            // lid knob
  const carry = F.part('carry swing', [0, .19, 0]);
  for (const x of [-1, 1]) { F.add(G.rbox(.005, .2, .018, .002).translate(x * (R + .008), .1, 0), d); F.add(new THREE.SphereGeometry(.0052, 10, 8).translate(x * (R + .012), .188, 0), d);
    const c = F.part(`catch ${x < 0 ? 'L' : 'R'}`, [x * (R + .008), .19, 0]); F.add(G.rbox(.014, .012, .024, .003).translate(x * (R + .006), .196, 0), d, null, c); F.turn(c, 'z', -x * 90, undefined, 'flip'); }   // the side catches flip off the lid's rim
  F.add(G.rbox(.158, .005, .02, .002).translate(0, -.0025, 0), d);                                                                      // the clamp's foot under the tiers
  F.add(arch(R + .008, .19, .11), d, 'handle', carry); F.turn(carry, 'x', -100);
  const free = ['catch L', 'catch R', 'carry swing'];
  F.slide(lid, .075, free); F.slide(t3, .045, free); F.slide(t2, .045, free);
  return F;
}
function kettle() {
  const top = .285, F = frame('kettle', top, 1.4), a = steel('#a9aba9', .46), d = steel('#6f7274', .5), k = M.paint('#23201f', { rough: .6, coat: .2 });
  F.add(G.lathe([[0, 0], [.07, 0], [.086, .008], [.098, .04], [.097, .075], [.084, .112], [.062, .134], [.05, .139], [.05, .146], [.046, .146], [.046, .137], [.058, .131], [.08, .108], [.092, .075], [.093, .04], [.082, .012], [.066, .005], [0, .005]], 48), a);   // open at the neck, hollow
  F.add(G.lathe([[0, .09], [.0855, .09], [.084, .1], [0, .1]], 48), new THREE.MeshStandardMaterial({ color: '#a9652f', roughness: .35 }));   // the tea in it
  const lid = F.part('lid', [0, .143, 0]);
  F.add(G.lathe([[0, .154], [.043, .148], [.043, .136], [.0455, .136], [.0455, .143], [.054, .143], [.054, .148], [.04, .158], [.012, .167], [0, .168]], 40), a, null, lid); F.add(new THREE.SphereGeometry(.0105, 14, 10).translate(0, .176, 0), k, null, lid);   // lid (its collar sits in the neck) and knob
  for (const y of [.02, .1]) F.add(new THREE.TorusGeometry(y < .05 ? .0925 : .0885, .0013, 6, 48).rotateX(PI / 2).translate(0, y, 0), d);
  const sp = new THREE.CatmullRomCurve3([new THREE.Vector3(0, .05, .085), new THREE.Vector3(0, .075, .125), new THREE.Vector3(0, .125, .15), new THREE.Vector3(0, .145, .172)]), tb = new THREE.TubeGeometry(sp, 20, .0165, 16), p = tb.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { const ring = Math.floor(i / 17), c = sp.getPoint(ring / 20), kk = 1.25 - .65 * ring / 20; v.fromBufferAttribute(p, i).sub(c).multiplyScalar(kk).add(c); p.setXYZ(i, v.x, v.y, v.z); } tb.computeVertexNormals(); F.add(tb, a);   // spout, narrower toward its mouth
  for (const x of [-1, 1]) { F.add(new THREE.TorusGeometry(.009, .003, 8, 16).rotateY(PI / 2).translate(x * .078, .134, 0), d);                   // ears of the bail
    F.add(G.rbox(.02, .008, .012, .002).translate(x * .0675, .126, 0), d); }                                                                  // the lugs that hold the ears on the body
  const carry = F.part('carry swing', [0, .136, 0]);
  F.add(arch(.078, .138, .147), d, 'handle', carry); F.turn(carry, 'x', -105);                                                               // falls back, away from the spout
  F.slide(lid, .07, ['carry swing']);
  return F;
}
function chaiRack() {
  const top = .24, F = frame('chai rack', top, 1.4), w = steel('#9ba1a6', .4), glass = new THREE.MeshPhysicalMaterial({ color: '#dfeaec', roughness: .06, metalness: 0, clearcoat: 1, transparent: true, opacity: .3, depthWrite: false }),
    tea = new THREE.MeshStandardMaterial({ color: '#b5713a', roughness: .5 }), foam = new THREE.MeshStandardMaterial({ color: '#d9a36a', roughness: .7 });
  const wire = (pts, r = .0024) => F.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), false, 'catmullrom', .02), 24, r, 8), w);
  const X = .082, Z = .054;
  for (const y of [.004, .05]) F.add(new THREE.TorusGeometry(1, .0024 / X, 8, 4).rotateZ(PI / 4).rotateX(PI / 2).scale(X * 1.4142 * 1.02, X, Z * 1.4142 * 1.02).translate(0, y, 0), w);   // base frame and rail
  for (const x of [-X, 0, X]) wire([[x, .004, -Z], [x, .004, Z]]); for (const z of [-Z, 0, Z]) wire([[-X, .004, z], [X, .004, z]]);
  for (const x of [-X, X]) for (const z of [-Z, Z]) wire([[x, .004, z], [x, .05, z]]);
  let no = 0;
  for (const x of [-.054, 0, .054]) { for (const [z0, z1] of [[-.056, -.048], [-.0058, .0058], [.048, .056]]) wire([[x, .05, z0], [x, .05, z1]], .0016);   // what holds the rings to the rail
    for (const z of [-.027, .027]) { F.add(new THREE.TorusGeometry(.0215, .0016, 6, 32).rotateX(PI / 2).translate(x, .05, z), w);                         // the glass's ring
      const one = F.part(`glass ${++no}`, [x, .008, z]), g = F.add(G.lathe([[0, .008], [.0165, .008], [.0185, .02], [.0215, .078], [.0205, .078], [.0175, .021], [0, .013]], 24).translate(x, 0, z), glass, null, one); g.renderOrder = 2;
      F.add(G.lathe([[0, .014], [.0165, .014], [.0198, .066], [0, .066]], 20).translate(x, 0, z), tea, null, one); F.add(new THREE.CylinderGeometry(.0199, .0199, .0015, 20).translate(x, .0668, z), foam, null, one);
      F.slide(one, .09); } }
  for (const x of [-X, X]) wire([[x, .05, 0], [x, .12, 0]], .003);
  // the bail of a wire carrier: straight sides, round shoulders, a level bar across the top that comes out on both sides of the fist
  const bail = [[-X, .12], [-X, .19], [-X + .006, .222], [-X + .026, .2366], [0, .2366], [X - .026, .2366], [X - .006, .222], [X, .19], [X, .12]].map(([x, y]) => new THREE.Vector3(x, y, 0));
  F.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(bail, false, 'centripetal'), 64, .0034, 8), w, 'handle');
  return F;
}
function jhola() {
  const top = .54, F = frame('jhola', top, 1.0), cloth = new THREE.MeshStandardMaterial({ color: '#e8dcc0', roughness: .96, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: '#a8322c', roughness: .95 }), ink = new THREE.MeshStandardMaterial({ color: '#23305e', roughness: .95 });
  // a soft full bag: an ellipse cross-section that bulges low and closes to a flat mouth
  const ring = (y, rx, rz, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const q = i / n * PI * 2, sx = Math.sign(Math.cos(q)) * Math.abs(Math.cos(q)) ** .62, sz = Math.sign(Math.sin(q)) * Math.abs(Math.sin(q)) ** .8; return [sx * rx, y, sz * rz]; });
  const soft = [], skin = (rows, mat) => { const n = rows()[0].length, R = rows(), idx = []; for (let j = 0; j < R.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(R.flat(2), 3)); g.setIndex(idx); g.computeVertexNormals(); soft.push(() => { g.attributes.position.array.set(rows().flat(2)); g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); }); return F.add(g, mat); };
  const P = [[0, .0, .0], [.002, .1, .05], [.012, .135, .075], [.05, .162, .096], [.12, .168, .1], [.2, .16, .08], [.26, .15, .05], [.3, .146, .032]], shut = P.map(r => r[2]), wide = [0, .05, .075, .096, .1, .108, .112, .112];   // half depths shut and open
  const lerpP = y => { let i = 0; while (i < P.length - 2 && y > P[i + 1][0]) i++; const u = (y - P[i][0]) / (P[i + 1][0] - P[i][0]); return [P[i][1] + (P[i + 1][1] - P[i][1]) * u, P[i][2] + (P[i + 1][2] - P[i][2]) * u]; };
  skin(() => P.map(([y, a, b]) => ring(y, a, b)), cloth);
  const strip = (y0, y1, m, o = .0015) => skin(() => [y0, (y0 + y1) / 2, y1].map(y => { const [a, b] = lerpP(y); return ring(y, a + o, b + o); }), m); strip(.085, .155, band); strip(.072, .08, ink); strip(.16, .168, ink); strip(.288, .3, band, .002);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { const m = F.add(new THREE.CircleGeometry(.013, 4), cloth); m.position.set(-.088 + i * .044, .12, s * (lerpP(.12)[1] * (1 - .12 * Math.abs(i - 2)) + .004)); if (s < 0) m.rotation.y = PI; }   // printed diamonds
  // inside: a folded shawl, an exercise book and a bottle of water, all resting on the bottom
  F.add(G.rbox(.17, .07, .085, .025).translate(-.015, .045, 0), ink); F.add(G.rbox(.12, .15, .016, .004).translate(-.035, .155, -.022), M.matte('#2f7d6d', .7));
  const water = M.matte('#9fb9c4', .3); F.add(new THREE.CylinderGeometry(.027, .027, .17, 20).translate(.075, .11, .006), water); F.add(new THREE.CylinderGeometry(.013, .013, .024, 14).translate(.075, .207, .006), band);
  for (const x of [-1, 1]) F.add(G.rbox(.052, .006, .023, .0025).translate(x * .122, .29, 0), band);                                       // the strap's ends, sewn into the corners of the mouth
  F.open({ name: 'mouth', kind: 'soft', motion: 'widen', axis: [1, 0, 0], limits: { m: [0, +(wide.at(-1) - shut.at(-1)).toFixed(4)] } }, k => { P.forEach((r, i) => { r[2] = shut[i] + (wide[i] - shut[i]) * k; }); for (const f of soft) f(); });
  const swing = F.part('strap swing', [0, .29, 0]); F.turn(swing, 'x', 35);
  F.add(new THREE.TorusGeometry(.1, .0032, 8, 36, PI).scale(1, .24 / .1, 3.6).translate(0, .29, 0), band, 'handle', swing);   // one broad cotton strap, flat in the fist
  return F;
}
export const IN_PROPS = { tiffin, kettle, chai_rack: chaiRack, jhola };

// the four side by side (?m=cast/in_props), or one close (&only=tiffin): front, three-quarter, side. &open=1: stills 0..11 = each prop shut, half, open, seen from above
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const only = ctx.Q.get('only'), L = Object.entries(IN_PROPS).filter(([k]) => !only || k === only), P = L.map(([, f], i) => { const p = f(ctx); p.group.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(p.group); p.group.position.set((i - (L.length - 1) / 2) * .42, -b.min.y, 0); ctx.scene.add(p.group); return p.group; });
  if (ctx.Q.get('open')) { const F = L.map(([, f]) => f(ctx)); for (const g of P) ctx.scene.remove(g);
    F.forEach(f => { f.group.updateMatrixWorld(true); f.group.position.y = -new THREE.Box3().setFromObject(f.group).min.y; f.group.rotation.y = -PI / 2 + .5; ctx.scene.add(f.group); });
    return { dur: F.length * 3, update(t) { const n = Math.min(F.length * 3 - 1, Math.floor(t + 1e-6)), i = Math.floor(n / 3); F.forEach((f, j) => { f.group.visible = j === i; }); F[i].set({ open: (n % 3) / 2 }); ctx.setCam([0, 1.95, 2.15], [0, .3, 0], 24); ctx.setFocus(3, { max: 0 }); } }; }
  return { dur: 3, update(t) { const k = Math.min(2, Math.floor(t + 1e-6)); for (const g of P) g.rotation.y = -PI / 2 + [0, .7, PI / 2][k]; ctx.setCam(only ? [0, .52, 2.5] : [0, .6, 7.2], [0, only ? .27 : .22, 0], 24); ctx.setFocus(4, { max: 0 }); } };
}
