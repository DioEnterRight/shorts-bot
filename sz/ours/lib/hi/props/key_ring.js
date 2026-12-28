// props/key_ring.js (Cons & Coins, on the Segment Zero engine): the bunch of keys a man in India carries in his hand: a steel ring with five old keys, each a
// different make, and a plain brass tag (no lettering). Built 1.5x real size (SZ rule for held things). Frame as props/br_handlamp.js: metres, Y up, origin = the
// top of the ring (the grip: the fist closes there), the ring across the closed fist (plane Z-Y), the keys hanging under the fist. No lettering, no brand.
//   The keys [A, assumed from common Indian locks]: a brass lever-lock key with a round bow, a steel padlock key with a three-lobed bow, a black iron pipe
//   (barrel) key, a square-bowed iron door key, a small nickel trunk key.
// What moves: the ring turns in the fist with the prop; every key and the tag hang plumb from the ring (gravity, whatever the ring's tilt) and swing, each at its
// own pace: a pure function of the film's time (ctx.preRender). A key that would pass through what is under it swings out and lies on it instead.
//   const K = build(ctx) → { group, grips, opens, set({ swing: 0..2 (how lively, default 1), t: seconds (without a film's clock) }) }
// demo(ctx): ?m=props/key_ring (front, three-quarter, side, and four moments of the swing from the front).
import * as M from '../kit/mat.js';
const { THREE } = M;
const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const RING = .056, WIRE = .0052, INK = '#1d1722';

// the drawn cast has an ink line round everything: a shell a few millimetres out, seen from inside only
function inked(geo, w = .0028) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal, sum = new Map(), key = i => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || V(); v.add(V(n.getX(i), n.getY(i), n.getZ(i))); sum.set(k, v); }
  for (let i = 0; i < p.count; i++) { const v = sum.get(key(i)).clone().normalize(); p.setXYZ(i, p.getX(i) + v.x * w, p.getY(i) + v.y * w, p.getZ(i) + v.z * w); }
  return g;
}
const inkM = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
function part(par, geo, mat, line = .0028) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; par.add(m); if (line) par.add(new THREE.Mesh(inked(geo, line), inkM)); return m; }
const metal = (color, rough = .6) => new THREE.MeshStandardMaterial({ color, metalness: .55, roughness: rough, envMapIntensity: 1 });

// flat key outlines in the plane Z-Y (shape x = the prop's z), hanging from the origin: the bow's hole is threaded on the ring, the key goes down from it
function flat(shape, depth = .0075) { return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: .0012, bevelSize: .0012, bevelSegments: 1, curveSegments: 20 }).translate(0, 0, -depth / 2).rotateY(PI / 2); }
const hole = (s, x, y, r) => { const h = new THREE.Path(); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); };
// a shank from y0 down to y1 (half width w) with the bit's teeth on one side: [from, to, reach] measured up from the shank's end
function shank(s, y0, y1, w, teeth, dir = 1) {
  s.moveTo(-dir * w, y0); s.lineTo(-dir * w, y1 + w); s.quadraticCurveTo(-dir * w, y1, 0, y1); s.quadraticCurveTo(dir * w, y1, dir * w, y1 + w);
  for (const [a, b, r] of teeth) { s.lineTo(dir * w, y1 + a + w); s.lineTo(dir * (w + r), y1 + a + w); s.lineTo(dir * (w + r), y1 + b + w); s.lineTo(dir * w, y1 + b + w); }
  s.lineTo(dir * w, y0);
}
function keyShape(kind) {
  const s = new THREE.Shape(), bow = new THREE.Shape();
  if (kind === 'lever') { shank(s, -.028, -.128, .0052, [[.002, .012, .016], [.017, .025, .011], [.029, .034, .015]]); bow.absarc(0, -.016, .019, 0, TAU, false); hole(bow, 0, -.012, .0095); }
  if (kind === 'padlock') { shank(s, -.03, -.104, .0062, [[.002, .008, .007], [.013, .021, .011], [.027, .033, .006], [.039, .046, .009]], -1);
    for (let i = 0; i <= 48; i++) { const a = i / 48 * TAU, r = .0175 + .0055 * Math.cos(3 * (a - PI / 2)); i ? bow.lineTo(r * Math.cos(a), -.018 + r * Math.sin(a)) : bow.moveTo(r * Math.cos(a), -.018 + r * Math.sin(a)); } hole(bow, 0, -.015, .0088); }
  if (kind === 'square') { shank(s, -.034, -.144, .006, [[0, .022, .024]]); const a = .019; bow.moveTo(-a, -.036); bow.lineTo(-a, -.006); bow.quadraticCurveTo(-a, .004, -a + .01, .004); bow.lineTo(a - .01, .004); bow.quadraticCurveTo(a, .004, a, -.006); bow.lineTo(a, -.036); bow.closePath(); hole(bow, 0, -.014, .0095); }
  if (kind === 'trunk') { shank(s, -.026, -.08, .0046, [[0, .007, .008], [.012, .017, .006]]); bow.absellipse(0, -.015, .013, .0175, 0, TAU, false, 0); hole(bow, 0, -.011, .0072); }
  return [s, bow];
}
function makeKey(par, kind, mat) {
  if (kind === 'pipe') {   // a barrel key: a round hollow shank, a ring bow, one broad bit
    part(par, new THREE.TorusGeometry(.0135, .0046, 10, 28).rotateY(PI / 2).translate(0, -.012, 0), mat);
    part(par, new THREE.CylinderGeometry(.0068, .0068, .092, 16).translate(0, -.071, 0), mat);
    part(par, new THREE.TorusGeometry(.0072, .0022, 8, 20).rotateX(PI / 2).translate(0, -.04, 0), mat, .002);
    part(par, new THREE.BoxGeometry(.0058, .026, .019).translate(0, -.103, .0128), mat);
    part(par, new THREE.CylinderGeometry(.0036, .0036, .002, 12).translate(0, -.1178, 0), new THREE.MeshStandardMaterial({ color: '#0c0b10', roughness: .9 }), 0);
    return .12;
  }
  const [s, bow] = keyShape(kind); part(par, flat(bow, .009), mat); part(par, flat(s), mat);
  return { lever: .128, padlock: .104, square: .144, trunk: .08 }[kind];
}

export function build(ctx) {
  const group = new THREE.Group(); group.name = 'key ring';
  const steel = metal('#c3c9d1', .55), brass = metal('#d6a43f', .5), nickel = metal('#e4e6e2', .55), iron = metal('#5d5a63', .65), dull = metal('#8f969f', .6);
  // the ring: the top arc is what the fist closes on, the rest carries the keys. A second turn of wire at one side, as a split ring has
  const onRing = (a, r = RING) => V(0, -RING + r * Math.cos(a), r * Math.sin(a));   // a = 0 at the top
  const arc = (a0, a1, r = WIRE) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 33 }, (_, i) => onRing(a0 + (a1 - a0) * i / 32))), 64, r, 10);
  const handle = new THREE.Group(); handle.name = 'handle'; group.add(handle);
  part(handle, arc(-1.3, 1.3), steel, .0026);
  const body = new THREE.Group(); body.name = 'key ring rest'; group.add(body);
  part(body, arc(1.3, TAU - 1.3), steel, .0026);
  part(body, new THREE.TorusGeometry(RING - .0005, WIRE * .7, 8, 40, 1.5).rotateZ(PI * 1.5 - .75).rotateY(PI / 2).translate(.0062, -RING, 0), dull, .002);
  // hung from the lower arc: [name, angle on the ring (PI = the bottom), side of the ring, turn about its own length, swing pace, phase]
  const HUNG = [['lever', PI - 1.02, .006, .34, 1.62, 0], ['square', PI - .5, -.007, -.18, 1.34, 2.1], ['pipe', PI + .04, .008, .1, 1.5, 4.0], ['tag', PI + .56, -.006, .24, 1.22, 1.1],
    ['padlock', PI + 1.0, .007, -.3, 1.74, 3.0], ['trunk', PI - 1.34, -.006, .5, 1.95, 5.2]];
  const MAT = { lever: brass, square: iron, pipe: iron, padlock: steel, trunk: nickel };
  const hung = HUNG.map(([name, a, dx, twist, pace, phase]) => {
    const pivot = new THREE.Group(); pivot.name = name === 'tag' ? 'brass tag' : `${name} key`; pivot.position.copy(onRing(a)); pivot.position.x += dx; group.add(pivot);
    const turn = new THREE.Group(); turn.rotation.y = twist; pivot.add(turn);
    let len;
    if (name === 'tag') {   // a plain oval of brass on a small split ring: no number, no name
      part(turn, new THREE.TorusGeometry(.0085, .0018, 6, 20).rotateY(PI / 2).translate(0, -.006, 0), steel, .0015);
      const s = new THREE.Shape(); s.absellipse(0, -.038, .021, .028, 0, TAU, false, 0); hole(s, 0, -.016, .0045); part(turn, flat(s, .004), brass);
      part(turn, new THREE.TorusGeometry(1, .08, 6, 32).rotateY(PI / 2).scale(.012, .021, .016).translate(.0034, -.041, 0), metal('#9c742a', .6), 0); len = .068;
    } else len = makeKey(turn, name, MAT[name]);
    return { pivot, len, pace, phase, fan: -.16 * Math.sin(a) + (name === 'trunk' ? .1 : 0) };   // the outer ones stand off a little, so none hangs inside another
  });
  const asked = { swing: 1 }, q = new THREE.Quaternion(), qy = new THREE.Quaternion(), e = new THREE.Euler(), ey = new THREE.Euler(), qs = new THREE.Quaternion(), at = V(), ray = new THREE.Raycaster(), DOWN = V(0, -1, 0);
  const solid = o => { for (let n = o; n; n = n.parent) { if (n === group || !n.visible || /^figure/.test(n.name)) return false; } return o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.material && o.material.colorWrite !== false && o.material.side !== THREE.BackSide && !o.material.transparent; };
  // what is under the ring: the highest surface below the grip (a table, a crate, the floor); nothing = the keys just hang
  const under = () => { if (!ctx.scene) return -1e3; group.getWorldPosition(at); ray.set(at, DOWN); ray.far = .5; const L = []; ctx.scene.traverse(o => { if (solid(o)) L.push(o); }); const h = ray.intersectObjects(L, false)[0]; return h ? h.point.y : -1e3; };
  const pose = t => {
    group.updateWorldMatrix(true, false); group.getWorldQuaternion(q);
    ey.setFromQuaternion(q, 'YXZ'); qy.setFromEuler(ey.set(0, ey.y, 0));   // the way the ring faces; its tilt is not passed on: the keys hang plumb
    const floor = group.parent ? under() : -1e3, inv = q.clone().invert();   // the build pose hangs straight: a film or a fixture measures the bunch hanging
    for (const h of hung) {
      const w = TAU * h.pace * t + h.phase, k = asked.swing, side = k * (.11 * Math.sin(w) + .035 * Math.sin(w * 2.3 + h.phase)), fore = k * .09 * Math.sin(w * .71 + 1.3 + h.phase);
      h.pivot.updateWorldMatrix(true, false); h.pivot.getWorldPosition(at);
      const room = at.y - floor, lie = room < h.len ? Math.acos(Math.max(.03, Math.min(1, (room - .004) / h.len))) : 0;   // no room to hang straight: it swings out and lies
      qs.setFromEuler(e.set(lie > .2 ? h.fan * .4 : side + h.fan, 0, fore * (lie > .2 ? 0 : 1) + lie * (Math.sin(h.phase) < 0 ? -1 : 1), 'XZY'));
      h.pivot.quaternion.copy(inv).multiply(qy).multiply(qs); h.pivot.updateMatrixWorld(true);
    }
  };
  const K = { group, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], opens: [],
    set(p = {}) { if (p.swing != null) asked.swing = Math.max(0, +p.swing); if (p.t != null) pose(+p.t); return K; } };
  pose(0);
  ctx.preRender?.push(t => pose(t));
  return K;
}
export async function demo(ctx) {
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const hooks = ctx.preRender.length, K = build(ctx); K.group.position.set(0, .34, 0); ctx.scene.add(K.group);
  ctx.preRender.splice(hooks);   // the sheet poses its own ring itself: each still is a moment of its own
  // the last two stills: the man of cast/in_topi.js holding his keys, whole figure (phone size) and close
  const R6 = await import('../cast/figure.js'), { CAST_IN, exOf } = await import('../cast/cast_in.js'), def = CAST_IN.topi, man = R6.make(ctx, def), held = build(ctx); ctx.scene.add(held.group);
  const q = V(.4, .92, .2), along = V(1, 0, 0), arm = { bar: { a: q.clone().addScaledVector(along, -.07), b: q.clone().addScaledVector(along, .07) }, p: q, kind: 'grip', pole: V(.9, -.6, -.35) };
  held.group.position.copy(q); held.group.rotation.y = -PI / 2;
  const VIEW = [0, .65, PI / 2, 0, 0, 0, 0, 'whole', 'close'];
  return { dur: VIEW.length, model: K.group, api: K, update(t) { const k = Math.min(VIEW.length - 1, Math.floor(t + 1e-6)), fig = typeof VIEW[k] === 'string'; K.group.visible = !fig; held.group.visible = fig;
    const S = R6.stand(man.G, [0, 0, 0], PI / 2, t, { seed: 2 });
    man.draw(fig ? { ...S, hands: { L: arm, R: { a: [.04, .4, -.8] } }, E: R6.expr(exOf(def, 'smile', R6.EX)) } : { on: false }, { t });
    if (fig) { if (VIEW[k] === 'whole') ctx.setCam([0, 1.15, 6.2], [0, .85, 0], 24); else ctx.setCam([q.x, q.y + .05, 1.9], [q.x - .05, q.y - .12, q.z], 24); ctx.setFocus(4, { max: 0 }); held.set({ t }); return; }
    K.group.rotation.y = -PI / 2 + VIEW[k]; K.set({ t: k < 3 ? 0 : (k - 3) * .17 }); ctx.setCam([0, .34, 1.05], [0, .245, 0], 24); ctx.setFocus(1.05, { max: 0 }); } };
}
