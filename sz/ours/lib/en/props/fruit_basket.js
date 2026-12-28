// props/fruit_basket.js (Cons & Coins, on the Segment Zero engine): a woven willow basket full of the grocery's fruit: apples, oranges, pears and lemons lying as they really came to rest. The fruit shapes and the willow's colour are the
// grocery's (shop_goods.js); how they lie is worked out here: each fruit is a few balls joined stiffly, let fall under its own weight into the basket, so that none passes through another or through the willow.
// Units: metres, y = 0 underneath, the handle runs across (x). 0.41 m wide, 0.38 m to the top of the handle. Nothing opens; every fruit is a spare of its own (grocery_apple, grocery_orange ...).
//   const K = await build(ctx, { parent, scale = 1 }) → { group, set, opens, dims, anchors, walk, grips, tick }
import * as THREE from 'three';
import * as Lt from '../kit/letter.js';
import { goods } from './shop_goods.js';

const PI = Math.PI, V = (...a) => new THREE.Vector3(...a);
// each fruit as balls [x, y, z, r] in its own frame (the frame its shape is drawn in)
const BALLS = {
  apple: [[0, .034, 0, .0385], [.005, .077, .003, .0025]], orange: [[0, .037, 0, .038]],
  lemon: [[-.025, .03, 0, .0245], [0, .03, 0, .0305], [.025, .03, 0, .0245]],
  pear: [[0, .036, 0, .0372], [.002, .066, 0, .025], [.003, .082, 0, .0155], [.010, .1105, .002, .0035]],
};
// how far each drawn shape stands out of its balls (measured on the meshes): kept clear between fruit
const PAD = { apple: .0036, orange: .0014, pear: .0019, lemon: .0028 };
const COUNT = { apple: 13, orange: 11, pear: 8, lemon: 9 };
// calm(): the shine never gets brighter than the lit skin allows: on the round shoulder of an apple the low sun drew a glowing white ring
const calm = (m, a = .7, b = .03) => { const f = m.onBeforeCompile, k = m.customProgramCacheKey(); m.onBeforeCompile = (sh, r) => { f.call(m, sh, r); sh.fragmentShader = sh.fragmentShader.replace('vec3 totalDiffuse =', `{ vec3 cap = ${a.toFixed(3)} * ( reflectedLight.directDiffuse + reflectedLight.indirectDiffuse ) + ${b.toFixed(3)}; reflectedLight.directSpecular = min( reflectedLight.directSpecular, cap ); reflectedLight.indirectSpecular = min( reflectedLight.indirectSpecular, cap ); }
	vec3 totalDiffuse =`); }; m.customProgramCacheKey = () => `${k} calm ${a} ${b}`; return m; };
const SHINE = { apple: [.4, .09], orange: [.42, .10], pear: [.38, .08], lemon: [.36, .11] };   // roughness, the soft light in the flesh
// the willow from inside: its floor, and how wide it is at a height (blender/shop_goods.py, less the rods and their weave)
const FLOOR = .0135, wall = y => .142 + .05 * Math.pow(Math.max(0, Math.min(y, .178)) / .17, .8) - .0092, RIM = .186;

function settle(seed) {
  const R = Lt.rng(seed), kinds = Object.entries(COUNT).flatMap(([k, n]) => Array(n).fill(k));
  for (let i = kinds.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const last = []; for (let i = kinds.length - 1; i >= 0 && last.length < 3; i--) if (kinds[i] === 'pear') last.push(...kinds.splice(i, 1)); kinds.push(...last);   // three pears are laid on last: they lie on top, side on, their shape in view
  const fruit = kinds.map((kind, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - .5) * 1.2, R() * 2 * PI, kind === 'pear' ? (R() < .5 ? -1 : 1) * (.7 + R() * .8) : (R() - .5) * 1.2)), a = R() * 2 * PI, d = Math.sqrt(R()) * .085;
    const at = V(Math.cos(a) * d, .06 + i * .019, Math.sin(a) * d), mid = V(...BALLS[kind][0].slice(0, 3));
    const balls = BALLS[kind].map(([x, y, z, r]) => { const p = V(x, y, z).sub(mid).applyQuaternion(q).add(at); return { p, was: p.clone(), r: r + PAD[kind], light: 1 / (r * r * r) }; });   // a stalk or a neck weighs little: a pear does not stand on its head
    const ties = []; for (let u = 0; u < balls.length; u++) for (let w = u + 1; w < balls.length; w++) ties.push([balls[u], balls[w], balls[u].p.distanceTo(balls[w].p)]);
    return { kind, balls, ties, q };
  });
  const all = fruit.flatMap((f, i) => f.balls.map(b => Object.assign(b, { f: i }))), D = V(), dt = 1 / 240;
  const live = all.filter(b => b.f < fruit.length - 3);   // the heap; the last three pears are laid on it afterwards
  const solve = () => {
    for (const f of fruit) for (const [a, b, l] of f.ties) { D.subVectors(b.p, a.p); const d = D.length() || 1e-6, u = a.light / (a.light + b.light); D.multiplyScalar((d - l) / d); a.p.addScaledVector(D, u); b.p.addScaledVector(D, u - 1); }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) { const a = live[i], b = live[j]; if (a.f === b.f) continue; D.subVectors(b.p, a.p); const need = a.r + b.r, d2 = D.lengthSq(); if (d2 >= need * need) continue;
      const d = Math.sqrt(d2) || 1e-6; D.multiplyScalar((need - d) / d / 2); a.p.sub(D); b.p.add(D); }
    for (const b of live) {
      if (b.p.y < FLOOR + b.r) { b.p.y = FLOOR + b.r; b.was.x += (b.p.x - b.was.x) * .5; b.was.z += (b.p.z - b.was.z) * .5; }
      const h = Math.hypot(b.p.x, b.p.z);
      if (b.p.y - b.r * .5 < RIM) { const lim = wall(b.p.y) - b.r; if (h > lim && h > 1e-6) { const k = lim / h; b.p.x *= k; b.p.z *= k; } }
      else if (h > .155) { b.p.x *= .155 / h; b.p.z *= .155 / h; }   // a fruit on the heap does not lean out over the rim
    }
  };
  for (let s = 0; s < 1500; s++) {
    for (const b of live) { const vx = (b.p.x - b.was.x) * .985, vy = (b.p.y - b.was.y) * .985, vz = (b.p.z - b.was.z) * .985; b.was.copy(b.p); b.p.x += vx; b.p.y += vy - 9.81 * dt * dt; b.p.z += vz; }
    solve(); solve(); solve();
  }
  for (let s = 0; s < 120; s++) solve();
  // laid on by hand, as a shopkeeper finishes a basket: on their sides (the neck a little down, as a pear lies), each let down into the lowest hollow near its place until it touches
  const rest = V(...BALLS.pear.at(-1).slice(0, 3)).sub(V(...BALLS.pear[0].slice(0, 3))).normalize();
  [[-.075, .05, -1, .35], [.06, .065, 1, .3], [.0, -.045, 1, -.15]].forEach(([x, z, ax, az], n) => {
    const f = fruit[fruit.length - 3 + n], dir = V(ax, 0, az).normalize().multiplyScalar(.9).setY(-.36).normalize(), q = new THREE.Quaternion().setFromUnitVectors(rest, dir);
    const off = BALLS.pear.map(b => V(...b.slice(0, 3)).sub(V(...BALLS.pear[0].slice(0, 3))).applyQuaternion(q));
    const hits = c => off.some((o, k) => { const p = D.copy(c).add(o), r = f.balls[k].r; return p.y < FLOOR + r || live.some(b => p.distanceTo(b.p) < b.r + r - .0095); });   // .0095 = the margin both balls carry and a hair more: skin must rest on skin
    let best = null; for (let u = -5; u <= 5; u++) for (let w = -5; w <= 5; w++) { const c = V(x + u * .008, .4, z + w * .008); if (Math.hypot(c.x, c.z) > .115) continue; while (!hits(c)) c.y -= .001; c.y += .001; if (!best || c.y < best.y) best = c.clone(); }
    f.q = q; f.balls.forEach((b, k) => b.p.copy(best).add(off[k])); live.push(...f.balls);
  });
  return fruit;
}

// the true room the instances take, point by point: the box of a turned box (three's own way) reaches under the basket's floor
function exact(I, geo) { const p = geo.attributes.position, m = new THREE.Matrix4(), v = V(), box = new THREE.Box3();
  for (let i = 0; i < I.count; i++) { I.getMatrixAt(i, m); for (let j = 0; j < p.count; j++) box.expandByPoint(v.fromBufferAttribute(p, j).applyMatrix4(m)); }
  I.boundingBox = box; I.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); }

// a twisted willow cord: three strands wound round one another along a path
function cord(G, mat, name, path, N, turns, closed, hold = null) {
  const F = path.computeFrenetFrames(N, closed), len = path.getLength();
  for (let k = 0; k < 3; k++) {
    const pts = []; for (let i = 0; i < (closed ? N : N + 1); i++) { const u = i / N, a = u * 2 * PI * turns + k * 2 * PI / 3; pts.push(path.getPointAt(u).addScaledVector(F.normals[i], .0048 * Math.cos(a)).addScaledVector(F.binormals[i], .0048 * Math.sin(a))); }
    const whole = rod(G, mat, name, new THREE.CatmullRomCurve3(pts, closed), N, .0055, closed, len);
    if (!hold) continue;
    for (const [i0, i1, into, n] of [[0, hold.from, G, name], [hold.from, hold.to, hold.group, hold.group.name], [hold.to, N, G, name]]) part(into, whole, n, i0, i1);
    whole.removeFromParent();
  }
}
function rod(G, mat, name, curve, N, r, closed, len = curve.getLength()) {
  const g = new THREE.TubeGeometry(curve, N, r, 8, closed), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * len, uv.getY(i) * 2 * PI * r);
  const m = new THREE.Mesh(g, mat); m.name = name; m.castShadow = m.receiveShadow = true; G.add(m); return m;
}

// the rings i0..i1 of a finished tube as a mesh of their own (the same vertices at the cut, so no crack opens there)
function part(G, whole, name, i0, i1) {
  const g = whole.geometry, ring = 9, out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, new THREE.BufferAttribute(a.array.slice(i0 * ring * a.itemSize, (i1 + 1) * ring * a.itemSize), a.itemSize));
  out.setIndex(Array.from(g.index.array.slice(0, (i1 - i0) * 48)));
  const m = new THREE.Mesh(out, whole.material); m.name = name; m.castShadow = m.receiveShadow = true; G.add(m);
}

const HOLD = V(.138, .334, 0);   // where the handle is taken: its right shoulder, above the fruit and the rim
// the basket, woven as a willow basket is: upright stakes, round rods passing before one and behind the next, the rows breaking joint, a twisted border on top and at the foot, a twisted handle
function willow(mat) {
  const W = new THREE.Group(); W.name = 'basket';
  const at = y => .142 + .05 * Math.pow(Math.max(0, y) / .17, .8), STAKES = 24, on = (a, r, y) => V(Math.cos(a) * r, y, Math.sin(a) * r);
  for (let i = 0; i < STAKES; i++) { const a = i / STAKES * 2 * PI; rod(W, mat, 'stake', new THREE.CatmullRomCurve3([.008, .04, .09, .135, .178].map(y => on(a, at(y), y))), 24, .004, false); }
  for (let row = 0; row < 18; row++) { const y = .014 + row * .0092, pts = [];
    for (let i = 0; i < STAKES * 6; i++) { const a = i / (STAKES * 6) * 2 * PI; pts.push(on(a, at(y) + .0045 * Math.cos(a * STAKES / 2 + row * PI), y)); }
    rod(W, mat, 'weaver', new THREE.CatmullRomCurve3(pts, true), STAKES * 8, .0054, true); }   // thick enough that no slit opens between the rows
  const ring = y => new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => on(i / 48 * 2 * PI, at(y), y)), true);
  cord(W, mat, 'rim', ring(.179), 480, 44, true); cord(W, mat, 'foot', ring(.0103), 384, 34, true);
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(.142, .142, .0095, 64), mat); floor.name = 'floor'; floor.position.y = FLOOR - .00475; floor.receiveShadow = true; W.add(floor);
  const H = new THREE.Group(); H.name = 'handle'; W.add(H);
  const arch = new THREE.CatmullRomCurve3([[-.189, .16], [-.195, .19], [-.178, .28], [-.11, .352], [0, .375], [.11, .352], [.178, .28], [.195, .19], [.189, .16]].map(([x, y]) => V(x, y, 0)));
  // the stretch of the handle the hand closes round is a node of its own ('hand hold'): the same cord, cut there
  let near = 0; for (let i = 1; i <= 160; i++) if (arch.getPointAt(i / 160).distanceTo(HOLD) < arch.getPointAt(near / 160).distanceTo(HOLD)) near = i;
  const hand = new THREE.Group(); hand.name = 'hand hold'; H.add(hand);
  cord(H, mat, 'handle', arch, 160, 7, false, { from: near - 18, to: near + 18, group: hand });
  return W;
}

// where a settled fruit's shape stands: its balls give its axis, its own roll is free
function pose(f, R) {
  const [first] = f.balls, mid = V(...BALLS[f.kind][0].slice(0, 3)), q = f.q.clone();
  if (f.balls.length > 1) { const rest = V(...BALLS[f.kind].at(-1).slice(0, 3)).sub(mid).normalize(), now = f.balls.at(-1).p.clone().sub(first.p).normalize();
    q.setFromUnitVectors(rest, now).multiply(new THREE.Quaternion().setFromAxisAngle(rest, R() * 2 * PI)); }
  return new THREE.Matrix4().compose(first.p.clone().sub(mid.applyQuaternion(q)), q, V(1, 1, 1));
}

export async function build(ctx, { parent = null, scale = 1 } = {}) {
  const K = await goods(ctx), group = new THREE.Group(); group.name = 'basket of fruit'; if (parent) parent.add(group);
  let mat = null; K.basket().traverse(o => { if (o.isMesh) mat = mat || o.material; });
  const basket = willow(mat); group.add(basket);
  const heap = new THREE.Group(); heap.name = 'fruit'; group.add(heap);
  const fruit = settle(23), R = Lt.rng(91), shiny = new Map();
  // the skin shines and holds a little light: the grocery's own picture of it, lit from within by itself
  const skin = (kind, m) => { if (!shiny.has(m)) { const c = m.clone(); if (c.map && /^fr_/.test(kind)) { const [rough, glow] = SHINE[kind.slice(3)]; c.roughness = rough; c.envMapIntensity = 1.15; c.emissive = new THREE.Color('#ffffff'); c.emissiveMap = c.map; c.emissiveIntensity = glow; if ('clearcoat' in c) { c.clearcoat = kind === 'fr_apple' ? 0 : .35; c.clearcoatRoughness = .25; } if (kind === 'fr_apple') calm(c, .9, .1); } shiny.set(m, c); } return shiny.get(m); };
  for (const kind of Object.keys(COUNT)) {
    const mine = fruit.filter(f => f.kind === kind), poses = mine.map(f => pose(f, R));
    for (const [k, geo] of K.shapes['one_' + kind]) { const I = new THREE.InstancedMesh(geo, skin(k, K.mats[k]), poses.length); poses.forEach((m, i) => I.setMatrixAt(i, m)); I.name = `${kind}s`; I.castShadow = I.receiveShadow = true; exact(I, geo); heap.add(I); }
  }
  group.scale.setScalar(scale); group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group, true), size = box.getSize(V());
  const k = q => q * scale, key = (t, x, y, z, ly, f) => [t, k(x), k(y), k(z), 0, k(ly), 0, f];
  const walk = { for: .9, legs: [{ name: 'round it', keys: [key(0, -.55, .55, .75, .16, 34), key(2.5, 0, .50, .82, .17, 32), key(5, .60, .52, .62, .16, 34), key(7, .22, .80, .40, .13, 36)] }], at: {} };
  const api = { group, opens: [], sections: [], plain: 'a basket of fruit: nothing on it opens', fixed: { handle: 'a willow basket\'s handle is bound fast into its wall: it does not swing' }, drawn: {}, walk,
    grips: [{ name: 'handle', part: 'hand hold', kind: 'bar', at: HOLD.clone().multiplyScalar(scale), along: [1, -.8, 0], palm: [-.8, -1, 0], from: [1, .1, 0] }],   // the handle's right shoulder, the palm on the willow from above: the fist stands clear of the rim and the fruit; reached from the side, round what the basket stands on
    dims: { W: size.x, H: size.y, D: size.z }, anchors: { middle: V(0, k(.16), 0), top: V(0, k(.381), 0) }, set: () => api, tick: () => api, lies: fruit.map(f => ({ kind: f.kind, balls: f.balls.map(b => [b.p.x, b.p.y, b.p.z, b.r]) })) };
  return api;
}
export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), S = await build(ctx, { parent: ctx.scene });
  return stage(ctx, S, { kind: 'counter', views: [{ pos: [-.50, .58, .78], look: [0, .17, 0], fov: 34 }, { pos: [.02, .48, .50], look: [0, .15, 0], fov: 32 }, { pos: [.42, .30, .34], look: [0, .13, 0], fov: 32 }, { pos: [-.12, .80, .28], look: [0, .11, 0], fov: 34 }] });
}
