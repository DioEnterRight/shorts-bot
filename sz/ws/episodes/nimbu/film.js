// film.js (nimbu): a lemon "falls" from a cart that nobody can see, and brings its buyers home. Our own story: design.md, lines.json. Every time comes from the words (clock.js).
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST_IN, exOf } from './cast/cast_in.js';
import * as ST from './lib/staging.js';
import { captionStyle } from './lib/caption_style.js';
import { clock, lemon as lemonWay, R, LOT, CART, BOARD, TILT, DIDI, TEA, COP, STOOL, KICK, GRAB, AT, LIE } from './clock.js';
import { build as lemonModel } from './lemon.js';
import { flight } from './camera.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), A3 = a => a.isVector3 ? a.clone() : V(...a), PI = Math.PI, lerp = THREE.MathUtils.lerp, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { mix: [a, b, u] }, turnTo = (a, b, u) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * u, yawTo = (p, q) => Math.atan2(q[2] - p[2], q[0] - p[0]);
const WHO = { didi: 'sabzi_didi', chaiwala: 'chaiwala', kid: 'cricket_kid', hawaldar: 'police', chacha: 'uncle' };
const HANG = { a: [.07, .17, -1.05] }, HOLD = p => ({ grip: p, kind: 'fist', palmB: [.2, -.6, -.7], poleB: [-.4, .5, -.7] });

export async function build(ctx) {
  for (const w of L.WORDS) w.w = w.w.replace(/[“”]/g, '');      // Hindi on the screen too, as Dio wants it (25 December): the voice's own Devanagari words
  const { TL_, TLE, DUR } = L, K = clock(L);
  // ── place and light: late violet evening, lamps on ──
  const SK = ctx.dry || await import('./world/skies.js'), sky = await SK.build(ctx, { preset: 'city_evening' }), st = sky.stateOf('city_evening'); sky.bake('city_evening'); { const S = L.STATES?.[st]; if (S) S.post = { ...S.post, sat: 1.14, contrast: .86, expo: 1.06 }; } ctx.setState(st, false, true); sky.set('city_evening');
  if (sky.U?.hor) { sky.U.zen.value.set('#3b3a9c'); sky.U.hor.value.set('#d3a3d4'); sky.U.sunCol.value.setRGB(.34, .17, .24); }
  ctx.scene.add(new THREE.HemisphereLight('#a9b6ff', '#c9a08c', 1.45));
  const BZ = await import('./sets/bazaar.js'), town = await BZ.build(ctx); town.group.name = 'bazaar';
  openGate(town.group);
  // a lamp of her own in the dark corner: a bulb on a wire from the tree, creamy, not orange
  { const p = new THREE.PointLight('#ffe9c8', 9, 9, 1.6); p.position.set(11.35, 2.75, -7.9); ctx.scene.add(p); const b = new THREE.Mesh(new THREE.SphereGeometry(.05, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff3d6' })), w = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, 1.9, 8), new THREE.MeshStandardMaterial({ color: '#1d1b1a' })); b.name = 'bulb'; w.name = 'bulb wire'; b.position.copy(p.position); w.position.set(11.35, 3.72, -7.9); ctx.scene.add(b, w); }
  const wood = new THREE.MeshStandardMaterial({ color: '#9a683c', roughness: .85 }), iron = new THREE.MeshStandardMaterial({ color: '#2f4a46', roughness: .6, metalness: .4 }), earth = new THREE.MeshStandardMaterial({ color: '#8a7456', roughness: 1 });
  const mesh = (n, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.name = n; o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o; }, grp = n => { const g = new THREE.Group(); g.name = n; ctx.scene.add(g); return g; };
  const cart = await BZ.PARTS.cart_vegetables_open(ctx); cart.name = 'vegetable cart'; cart.position.set(...CART); ctx.scene.add(cart);
  // tomatoes and carrots of our own: they are seen from close by
  const pileOf = (n, geo, m, spots) => { const o = new THREE.InstancedMesh(geo, m, spots.length), M = new THREE.Object3D(); o.name = n; o.castShadow = o.receiveShadow = true; spots.forEach(([x, y, z, rx, ry, rz, k], i) => { M.position.set(CART[0] + x, LOT + y, CART[2] + z); M.rotation.set(rx, ry, rz); M.scale.setScalar(k); M.updateMatrix(); o.setMatrixAt(i, M.matrix); }); o.frustumCulled = false; ctx.scene.add(o); return o; }, rnd = i => { const q = Math.sin(i * 127.1 + 4.7) * 43758.5453; return q - Math.floor(q); };
  const tomGeo = new THREE.SphereGeometry(.056, 36, 26); { const Pp = tomGeo.attributes.position, v = V(0, 0, 0); for (let i = 0; i < Pp.count; i++) { v.fromBufferAttribute(Pp, i); const a = Math.atan2(v.z, v.x), k = 1 + .025 * Math.cos(5 * a) * (v.y > 0 ? v.y / .056 : 0); Pp.setXYZ(i, v.x * k, v.y * .84 - (v.y > .035 ? .3 * (v.y - .035) : 0), v.z * k); } tomGeo.computeVertexNormals(); }
  const tomMat = new THREE.MeshPhysicalMaterial({ color: '#d92c1e', roughness: .32, clearcoat: .5, clearcoatRoughness: .25 }), T0 = []; for (let l = 0; l < 3; l++) for (let i = 0; i < 4 - l; i++) for (let j = 0; j < 7 - l; j++) { const q = l * 97 + i * 11 + j; T0.push([-.651 + (i - (3 - l) / 2) * .100, .935 + .048 + l * .078, (j - (6 - l) / 2) * .112, (rnd(q) - .5) * .7, rnd(q + 3) * 6, (rnd(q + 7) - .5) * .7, .94 + .12 * rnd(q + 5)]); }
  pileOf('tomatoes', tomGeo, tomMat, T0);
  const carGeo = new THREE.LatheGeometry([[0, -.105], [.006, -.10], [.013, -.06], [.020, 0], [.025, .05], [.024, .072], [.012, .08], [0, .08]].map(q => new THREE.Vector2(...q)), 20), leafGeo = new THREE.ConeGeometry(.016, .075, 7).translate(0, .112, 0), C0 = []; for (let l = 0; l < 4; l++) for (let j = 0; j < 15 - l; j++) for (let i = 0; i < 2; i++) { const q = l * 71 + j * 5 + i; C0.push([.651 + (i - .5) * .185 + (rnd(q) - .5) * .02, .958 + l * .040, (j - (14 - l) / 2) * .054, 0, (rnd(q + 2) - .5) * .22, (i ? -1 : 1) * PI / 2 + (rnd(q + 9) - .5) * .12, .95 + .2 * rnd(q + 4)]); }
  pileOf('carrots', carGeo, new THREE.MeshStandardMaterial({ color: '#f0761a', roughness: .6 }), C0); pileOf('carrot leaves', leafGeo, new THREE.MeshStandardMaterial({ color: '#4f8f34', roughness: .9 }), C0);
  const tom = new THREE.Group(); tom.name = 'tomato'; tom.userData.szGrip = 'handle'; { const b = new THREE.Mesh(tomGeo, tomMat); b.name = 'handle'; b.castShadow = true; tom.add(b); } ctx.scene.add(tom); const TOMS = V(CART[0] - .651, LOT + .983 + 3 * .078 - .012, CART[2] - .20);
  { const b = grp('slanting board'); b.position.set(...BOARD); b.rotation.x = TILT; b.add(mesh('plank', new THREE.BoxGeometry(.27, .016, .50), wood)); for (const s of [-1, 1]) b.add(mesh('rim', new THREE.BoxGeometry(.012, .035, .50), wood, s * .13, .018)); b.add(mesh('rim', new THREE.BoxGeometry(.27, .035, .012), wood, 0, .018, -.244));
    const leg = grp('board legs'); for (const [x, z] of [[-.11, -.18], [-.11, .18], [.11, -.18], [.11, .18]]) { const h = BOARD[1] - LOT - Math.sin(TILT) * z; leg.add(mesh('leg', new THREE.BoxGeometry(.03, h, .03), wood, BOARD[0] + x, LOT + h / 2, BOARD[2] + z)); } }
  { const g = grp('gate'); for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(11.7 + s * .55, 0, -6.12); w.rotation.y = s > 0 ? 1.45 : PI - 1.45; for (let i = 0; i < 5; i++) w.add(mesh('gate bar', new THREE.BoxGeometry(.02, 1.55, .02), iron, .04 + i * .115, 1.0, 0)); for (const y of [.35, 1.0, 1.7]) w.add(mesh('gate bar', new THREE.BoxGeometry(.52, .03, .03), iron, .27, y, 0)); g.add(w); } }
  { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(.95, 0); s.lineTo(.95, .085); s.closePath(); const r = mesh('earth ramp', new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false }).rotateY(-PI / 2), earth, 12.45, LOT - .002, -6.95); ctx.scene.add(r); }
  const stool = BZ.PARTS.stool(ctx); const seatG = (await stool); seatG.name = 'stool'; seatG.position.set(...STOOL); ctx.scene.add(seatG); seatG.updateMatrixWorld(true);
  // ── the lemon ──
  const cYaw = Math.atan2(-.55, 1), cF = [Math.cos(cYaw), Math.sin(cYaw)], sTop = ST.topOf(seatG), END = [STOOL[0] + cF[0] * (.52 + R) + .11 * -cF[1] * -1, STOOL[2] + cF[1] * (.52 + R) - .11 * cF[0]];
  const way = lemonWay(K, END), lem = lemonModel(ctx);
  // ── the people ──
  const P = {}; for (const [n, id] of Object.entries(WHO)) { P[n] = R6.make(ctx, { ...CAST_IN[id], name: n }); P[n].id = id; }
  const face = (n, e, t, on = 0) => { const sd = n.length, x = { ...exOf(CAST_IN[WHO[n]], e, R6.EX), blink: R6.blink(t, sd) }; return R6.expr(on ? { ...x, ...R6.talkE(t, on, sd) } : x); }, says = (k, t) => t > TL_(k) - .02 && t < TLE(k) + .02 ? 1 : 0;
  const lp = t => V(...way.pos(t));
  // somebody who stands, runs along points from t0 to t1 and stands again (looking along yaw1)
  const mover = (G, pts, t0, t1, yaw0, yaw1, o = {}) => { const C = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), len = C.getLength(), at = s => s <= 0 ? C.getPointAt(0).addScaledVector(C.getTangentAt(0), s) : s >= len ? C.getPointAt(1).addScaledVector(C.getTangentAt(1), s - len) : C.getPointAt(clamp(s / len)), W = o.walk ? (G, p, s) => A.walk(G, p, s) : A.run;
    const sOf = t => { const u = clamp((t - t0) / (t1 - t0)), e = .16; return len * (u < e ? u * u / (2 * e * (1 - e)) : u > 1 - e ? 1 - (1 - u) ** 2 / (2 * e * (1 - e)) : (u - e / 2) / (1 - e)); };
    return t => { const a = C.getPointAt(0), b = C.getPointAt(1); if (t <= t0) return R6.stand(G, a, yaw0, t, { seed: G.TL * 9 }); if (t >= t1 + .22) return R6.stand(G, b, yaw1, t, { seed: G.TL * 7 }); const q = W(G, at, sOf(t), { stride: Math.min(1.7, 2.2 * (G.th + G.sh) + .35) });
      const k0 = ss(seg(t, t0, t0 + .22)), k1 = ss(seg(t, t1 - .10, t1 + .22)); return k1 > 0 ? R6.mixS(q, R6.stand(G, b, yaw1, t, { seed: G.TL * 7 }), k1) : k0 < 1 ? R6.mixS(R6.stand(G, a, yaw0, t, { seed: G.TL * 9 }), q, k0) : q; }; };
  const G = n => P[n].G, hand = (n, k = 'R') => P[n].J ? P[n].J['pa' + k].clone().addScaledVector(P[n].J['hn' + k], R * .75) : V();

  // meeting places round the uncle, then the way home, then the way in through the gate
  const SPOT = { chaiwala: [-15.85, 0, 1.95], kid: [-16.45, 0, 1.70], hawaldar: [-15.35, 0, 2.45], chacha: [-17.3, 0, 2.05] }, back = (n, dx) => [[...SPOT[n]], [SPOT[n][0] + 2, 0, SPOT[n][2] * .7], [SPOT[n][0] + 7 + dx, 0, SPOT[n][2] * .5]];
  const goT = mover(G('chaiwala'), [TEA.slice(), [2.5, 0, -.35], [-4, 0, .9], [-10, 0, 1.15], SPOT.chaiwala], TLE(5) - .25, K.up + .35, yawTo(TEA, [8, 0, 1.2]), yawTo(SPOT.chaiwala, STOOL));
  const goK0 = mover(G('kid'), [[1.5, 0, 3.15], [.3, 0, 1.9], [-1.98, 0, .62]], K.kidRun, K.kick - .22, yawTo([1.5, 0, 3.15], [6, 0, -1]), yawTo([-1.98, 0, .62], KICK)), goK = mover(G('kid'), [[-1.98, 0, .62], [-6, 0, 1.0], [-11.5, 0, 1.5], SPOT.kid], K.kick + .55, K.up + .15, yawTo([-1.98, 0, .62], KICK), yawTo(SPOT.kid, STOOL));
  const goC = mover(G('hawaldar'), [COP.slice(), [-12.5, 0, .9], SPOT.hawaldar], way.boots + 1.0, K.up + .25, PI, yawTo(SPOT.hawaldar, STOOL));
  const home = Object.fromEntries(Object.keys(SPOT).map((n, i) => [n, mover(G(n), back(n, [0, .3, .2, .9][i]), TLE(11) + .05 + i * .06, K.cut + .8, yawTo(SPOT[n], [0, 0, 0]), 0, { walk: true })]));
  const inn = Object.fromEntries([['kid', 0], ['chacha', .40], ['hawaldar', .80], ['chaiwala', 1.25]].map(([n, d]) => { const a = AT[n], t0 = K.cut + .40 + d, len = 3.2; return [n, mover(G(n), [[11.7, .16, -4.9 + d * .25], [11.7, .16, -5.95], [lerp(11.7, a[0], .55), LOT, -6.55], a], t0, Math.min(t0 + 2.1, TL_(14) + .55 + d * .75), -PI / 2, -PI / 2 + (n === 'hawaldar' ? .12 : 0), { walk: n !== 'kid' })]; }));
  const DOTP = (k) => V(10.86, 1.24, -8.02), PASS = V(11.02, 1.14, -7.62);                                                                 // where didi takes it, where the uncle passes it on

  const pose = {
    didi(t) { const B = V(...LIE), S = R6.stand(G('didi'), DIDI, PI / 2, t, { seed: 4 }), calls = says(2, t), end = ss(seg(t, K.take - .5, K.take)), f0 = 1 - ss(seg(t, K.go - .16, K.go + .10));
      const top = { grip: B.clone().add(V(.012, .052, -.03)), kind: 'point', palmB: [.2, 0, -1], poleB: [-.4, .6, -.6] }, rest = { a: [.42, .24, -.55], kind: 'open', poleB: [-.5, .7, -.4] }; let RH = mix(rest, top, f0), LH = HANG; S.lean = lerp(.05, .20, f0);
      if (t > TL_(2) - .35 && t < K.cut) { const u = ss(seg(t, TL_(2) - .35, TL_(2) + .05)); S.lean = lerp(S.lean, .30, u); LH = mix(HANG, { head: [.72, .55, -.42], kind: 'open', palmB: [-.6, 0, .4] }, u); S.lookAt = lp(t); }
      if (t >= K.cut) { const w = 1 - ss(seg(t, TL_(14) - .2, TL_(14) + .4)), idle = { grip: V(...BOARD).add(V(0, .035, -.06)), kind: 'open', palmB: [0, 0, -1], poleB: [-.4, .6, -.6] }; RH = mix(rest, idle, w); S.lean = .10; S.lookAt = P.chacha.J ? P.chacha.J.Hc : null;
        const a = TL_(15) - .85, b = TL_(18) + .2, chest = { chest: [.40, .22, -.10], kind: 'fist', palmB: [-.1, -.5, -.8] }; LH = t < a ? mix(HANG, HOLD(TOMS), ss(seg(t, a - .55, a))) : t < b ? mix(mix(HOLD(TOMS), chest, ss(seg(t, a + .05, a + .55))), HOLD(TOMS), ss(seg(t, b - .55, b))) : mix(HOLD(TOMS), HANG, ss(seg(t, b + .05, b + .55)));
        if (t > K.take - .55) { const u1 = ss(seg(t, K.take - .5, K.take)), u2 = ss(seg(t, K.lay - .15, K.laid)), over = V(...LIE).add(V(0, .055, -.02)); RH = u2 > 0 ? mix(HOLD(DOTP()), HOLD(over), u2) : mix(rest, HOLD(DOTP()), u1); if (t > K.laid) RH = mix(HOLD(over), top, ss(seg(t, K.laid, K.laid + .3))); S.lean = lerp(.10, .24, u1); S.lookAt = t < TLE(20) - .5 ? (P.hawaldar.J ? P.hawaldar.J.Hc : null) : t < K.lay ? V(12.2, 1.2, -7.2) : t < TLE(21) - .2 ? B : V(12.0, 1.3, -7.0); } }
      S.hands = { R: RH, L: LH }; const e = calls ? 'yell' : t < K.go ? 'calm' : t < K.cut ? 'surprise' : t < TL_(15) ? 'calm' : t < TL_(19) ? 'deadpan' : t > TL_(21) + .1 ? 'smile' : 'calm'; S.E = face('didi', e, t, says(2, t) || says(15, t) || says(20, t) || says(21, t)); return S; },
    chaiwala(t) { let S; if (t < TLE(5) - .25) { const y0 = yawTo(TEA, [8, 0, 1.2]), y1 = yawTo(TEA, GRAB), tu = ss(seg(t, K.grabs - .75, K.grabs - .25)), dn = env(t, K.grabs, K.tea - .02, K.tea + .30, K.tea + .85), a = turnTo(turnTo(y0, y1, tu), yawTo(TEA, [-2, 0, .2]), ss(seg(t, K.tea + .35, K.tea + .85)));
          S = R6.stand(G('chaiwala'), V(...TEA).lerp(V(GRAB[0] + .16, 0, GRAB[2] - .50), ss(seg(t, K.grabs - .30, K.grabs + .12))), a, t, { seed: 2 }); S.crouch = lerp(S.crouch, .60, dn); S.lean = lerp(.02, .95, dn); S.head = { yaw: 0, pitch: -.35 * dn, tilt: 0 };
          const reach = t < K.tea ? lp(K.tea).add(V(0, .03, 0)) : lp(K.tea).add(V(-.10, .02, .02)); S.hands = { R: mix(HANG, { grip: reach, kind: 'open', palmB: [.3, 0, -1], poleB: [-.4, .6, -.4] }, dn), L: mix(HANG, { a: [-.3, .5, -.5], kind: 'open' }, dn) }; if (t > K.tea + .5) S.hands.R = mix(HANG, { a: [.7, .2, -.1], kind: 'open' }, ss(seg(t, K.tea + .5, K.tea + .9))); if (t > K.grabs - .75) S.lookAt = lp(t); }
      else if (t < TLE(11) + .05) S = goT(t); else if (t < K.cut) S = home.chaiwala(t); else S = inn.chaiwala(t);
      if (t > K.cut && t > K.point - .4) { const u = env(t, K.point - .35, K.point, TLE(16) + .5, TLE(16) + .9); S.hands = { ...S.hands, R: mix((S.hands || {}).R || HANG, { aim: V(11.35, 1.0, -8.1), kind: 'point', reach: .8 }, u) }; S.lookAt = t < TLE(16) + .3 ? V(11.35, 1.0, -8.2) : P.didi.J?.Hc; }
      S.E = face('chaiwala', says(5, t) ? 'surprise' : t < K.tea ? 'effort' : t < K.cut ? 'surprise' : 'smile', t, says(5, t) || says(16, t)); return S; },
    kid(t) { let S; if (t < K.kick + .55) { S = goK0(t); const lo = env(t, K.kick - .75, K.kick - .40, K.kick - .02, K.kick + .25), f = env(t, K.kick - .16, K.kick, K.kick + .12, K.kick + .42); S.lean = lerp(S.lean ?? .02, .62, lo); S.crouch = lerp(S.crouch ?? .97, .82, lo); const q = lp(Math.min(t, K.kick)).add(V(0, .16, 0)), sd = V(.10, 0, .16);
          S.hands = { L: mix((S.hands || {}).L || HANG, { grip: q.clone().add(sd), kind: 'open' }, lo), R: mix((S.hands || {}).R || HANG, { grip: q.clone().sub(sd), kind: 'open' }, lo) }; if (f > 0 && S.feet?.R) { const p0 = A3(S.feet.R.p || S.feet.R.ank || S.pos), k = lp(K.kick); S.feet = { ...S.feet, R: { p: p0.lerp(V(k.x + .13, .015, k.z + .05), f), yaw: PI, pitch: -.12 * f } }; } S.lookAt = lp(t); }
      else if (t < TLE(11) + .05) S = goK(t); else if (t < K.cut) S = home.kid(t); else S = inn.kid(t);
      if (t > K.toe - .5) { const u = env(t, K.toe - .4, K.toe, TLE(18), TLE(18) + .4); if (S.feet) { S.pos = A3(S.pos).add(V(0, .05 * u, 0)); for (const k of ['L', 'R']) if (S.feet[k]?.p) S.feet[k] = { ...S.feet[k], pitch: .55 * u }; } S.hands = { ...S.hands, R: mix(HANG, { aim: V(12.6, 1.0, -8.0), kind: 'point', reach: .85 }, env(t, K.toe - .2, K.toe + .1, TLE(17) + .3, TLE(17) + .7)) }; S.lookAt = V(12.6, .95, -8.2); }
      S.E = face('kid', says(6, t) ? 'yell' : t < K.kick ? 'grin' : t < K.cut ? 'surprise' : 'smile', t, says(6, t) || says(17, t)); return S; },
    hawaldar(t) { let S; const b = way.boots; if (t < b + 1.0) { const a = [-9.4, 0, -1.55], u = ss(seg(t, K.copStep, K.copStep + .55)), tu = ss(seg(t, b + .25, b + .85)), wide = ss(seg(t, K.copStep + .35, K.copStep + .7)) * (1 - ss(seg(t, b + .5, b + .95))); S = R6.stand(G('hawaldar'), V(...a).lerp(V(...COP), u), turnTo(turnTo(-PI / 2 - .4, 0, u), PI, tu), t, { seed: 6 });
          for (const [k, sg] of [['L', 1], ['R', -1]]) { const p = A3(S.feet[k].p); p.z += (tu < .5 ? sg : -sg) * -.0 + 0; p.addScaledVector(V(0, 0, 1), (p.z >= COP[2] ? 1 : -1) * .15 * wide); S.feet[k] = { ...S.feet[k], p }; } const up = env(t, K.copStep + .15, K.copStep + .5, b + .55, b + .95); S.hands = { R: mix(HANG, { a: [.95, .05, .30], kind: 'open', palm: V(1, 0, 0), poleB: [-.2, .9, -.3] }, up), L: { a: [.12, .42, -.72], kind: 'fist' } }; S.crouch = lerp(S.crouch, .94, wide); S.lookAt = lp(t); }
      else if (t < TLE(11) + .05) S = goC(t); else if (t < K.cut) S = home.hawaldar(t); else S = inn.hawaldar(t);
      if (t > K.hand - .75) { const u0 = ss(seg(t, K.hand - .7, K.hand)), u1 = ss(seg(t, K.hand + .15, K.hand + .75)), u2 = ss(seg(t, K.find - .3, K.find + .25)), u3 = ss(seg(t, K.take - .75, K.take - .1)), u4 = ss(seg(t, K.take + .05, K.take + .6)), carry = { chest: [.34, .10, -.30], kind: 'fist', palmB: [.2, -.6, -.7] }, look = { chest: [.44, .24, -.16], kind: 'fist', palmB: [.2, -.6, -.7] };
        let h = mix(HANG, HOLD(PASS), u0); if (u1 > 0) h = mix(HOLD(PASS), carry, u1); if (u2 > 0) h = mix(carry, look, u2); if (u3 > 0) h = mix(look, HOLD(DOTP()), u3); if (u4 > 0) h = mix({ ...HOLD(DOTP()), kind: 'open' }, HANG, u4); S.hands = { ...S.hands, L: h, R: HANG }; S.lookAt = t < K.hand + .2 ? PASS : t > K.find - .3 && t < K.take ? hand('hawaldar', 'L') : P.didi.J?.Hc; }
      S.E = face('hawaldar', says(8, t) ? 'yell' : t < b + .3 ? 'stern' : t < K.cut ? 'surprise' : t > K.find ? 'think' : 'calm', t, says(8, t) || says(19, t)); return S; },
    chacha(t) { let S; const up = ss(seg(t, K.leave - .55, K.leave + .15)), pick = lp(K.stop + 1); if (t < K.cut) { const sit = ST.sitOn(G('chacha'), seatG, cYaw, { groundY: 0 }); S = t < TLE(11) + .15 ? sit : home.chacha(t);
          if (t < TLE(11) + .15) { const dn = env(t, K.stop - .15, K.pick + .25, K.pick + .45, K.up - .02), h = ss(seg(t, K.pick + .45, K.up)); S.lean = lerp(-.04, .85, dn); const high = { chest: [.46, .18, .30], kind: 'fist', palmB: [.2, -.6, -.7] }, knee = { a: [.5, .06, -.5] }; S.hands = { L: knee, R: h > 0 ? mix(HOLD(pick.clone().add(V(0, .01, 0))), high, h) : mix(knee, HOLD(pick.clone().add(V(0, .01, 0))), ss(seg(t, K.stop - .10, K.pick + .30))) }; S.lookAt = t < K.up - .2 ? lp(t) : t < K.up + .8 ? hand('chacha') : V(-15.9, 1.4, .8); if (up > 0) S = R6.mixS(S, home.chacha(t), up); }
          else S.hands = { ...S.hands, R: { chest: [.36, .12, -.12], kind: 'fist', palmB: [.2, -.6, -.7] } }; }
      else { S = inn.chacha(t); const carry = { chest: [.36, .12, -.12], kind: 'fist', palmB: [.2, -.6, -.7] }, u0 = ss(seg(t, K.hand - .7, K.hand)), u1 = ss(seg(t, K.hand + .05, K.hand + .6)); S.hands = { ...S.hands, L: HANG, R: u1 > 0 ? mix({ ...HOLD(PASS), kind: 'open' }, HANG, u1) : mix(carry, HOLD(PASS), u0) }; S.lookAt = t < TL_(15) ? V(11.4, .98, -8.2) : P.didi.J?.Hc; }
      S.E = face('chacha', t < K.stop ? 'calm' : t < K.up ? 'surprise' : t < K.cut ? 'think' : t < TL_(15) + .4 ? 'surprise' : 'smile', t, says(11, t) || says(14, t)); return S; },
  };
  function env(t, a, b, c, d) { return ss(seg(t, a, b)) * (1 - ss(seg(t, c, d))); }
  // who has the lemon: rolling → uncle's right hand → policeman's left hand → didi's right hand → the board
  const holder = t => t < K.pick + .42 ? null : t < K.hand + .03 ? ['chacha', 'R'] : t < K.take + .03 ? ['hawaldar', 'L'] : t < K.laid ? ['didi', 'R'] : null;
  const putLemon = t => { const h = holder(t), X = V(1, 0, 0), Y = V(0, 1, 0); lem.visible = true;
    if (!h) { if (t > K.cut) { lem.position.set(...LIE); lem.rotation.set(TILT - .25, 0, 0); } else { const d = way.dir(Math.max(t, K.land)), axis = V(d[1], 0, -d[0]).multiplyScalar(-1), q0 = new THREE.Quaternion().setFromUnitVectors(X, axis.clone().normalize()), k = ss(seg(t, K.go, K.land)), base = new THREE.Quaternion().slerp(q0, k); lem.quaternion.copy(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0).applyQuaternion(base), way.spin(Math.min(t, K.stop)) - .25 + TILT * (t < K.off ? 1 : 0)).multiply(base)); lem.position.copy(lp(t)); } }
    else { const p = hand(...h); lem.position.copy(p); const c = camAt(t), z = V(c[0], c[1], c[2]).sub(p).normalize(); lem.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V().crossVectors(z, Y).normalize(), z, V().crossVectors(V().crossVectors(z, Y).normalize(), z).normalize())); }      // the dot looks at us: that is why it is held up
    lem.updateMatrixWorld(true);
    { const a = TL_(15) - .85, b = TL_(18) + .2; if (t > a && t < b) tom.position.copy(P.didi.J.paL).addScaledVector(P.didi.J.hnL, .035); else tom.position.copy(TOMS); tom.updateMatrixWorld(true); } };

  // ── camera ── it asks for other seconds than the drawn one, so it follows pure places, not the drawn figures
  const headY = n => { const g = G(n); return 2 * 0 + (g.th + g.sh) + g.foot + g.TL + g.R * .9; }, at3 = (p, y) => [p[0], (p[1] || 0) + y, p[2]];
  const pathOf = (m, t) => { const p = A3(m(t).pos); return [p.x, p.y, p.z]; };
  const H = { chaiwala: t => t < K.cut ? at3(t < TLE(5) - .25 ? [GRAB[0] + .16, 0, GRAB[2] - .5] : pathOf(goT, t), headY('chaiwala')) : at3(AT.chaiwala, headY('chaiwala')), chacha: () => [STOOL[0] + .1, sTop.y + G('chacha').TL + .28, STOOL[2] - .05], hand: () => [-16.75, 1.30, 2.3],
    group: t => { const q = ['chacha', 'chaiwala', 'kid', 'hawaldar'].map(n => pathOf(home[n], t)); return [q.reduce((s, p) => s + p[0], 0) / 4, 1.0, q.reduce((s, p) => s + p[2], 0) / 4]; }, pass: () => [PASS.x, PASS.y, PASS.z], didi: () => at3(DIDI, headY('didi')), kid: () => at3(AT.kid, headY('kid')), dot: t => t < K.take - .4 ? [10.44, 1.30, -7.82] : [DOTP().x, DOTP().y, DOTP().z] };
  const camAt = flight(K, L, way, H);
  const near = t => { const c = camAt(t); return [c[3], c[4], c[5]]; };
  // everybody in his place at second t. The checks ask subjects(t) and contacts(t) for seconds nobody has drawn, so these seat the people themselves
  let seatT = NaN; const seat = t => { if (t === seatT) return; seatT = t; for (const n of ['chacha', 'hawaldar', 'chaiwala', 'kid', 'didi']) { const S = pose[n](t); if (S.lookAt === undefined || S.lookAt === null) delete S.lookAt; P[n].draw(S, { t }); } putLemon(t); };
  const api = {
    dur: DUR, camAt, noDof: [], cuts: [{ t: K.cut, why: 'they have walked the whole length of the bazaar back to the old wall' }],
    staging: { establish: Math.max(1.5, TLE(3)), enters: [], free: [{ match: 'lemon', t0: K.go, t1: K.pick + .5, why: 'a lemon that rolls away: the slope of the board, the tea man\'s fingers and the boy\'s shoe push it' }], pops: [{ match: 'lemon', t0: K.cut - .05, t1: K.cut + .05, why: 'the cut' }] },
    subjects: t => { seat(t); const k = [[0, 'lemon'], [TL_(2), 'didi'], [TL_(3), 'lemon'], [TL_(4), 'chaiwala'], [TL_(6), 'kid'], [K.kick + .05, 'lemon'], [TL_(8), 'hawaldar'], [TL_(9), 'lemon'], [TL_(11), 'chacha'], [K.cut, 'didi'], [TL_(14), 'chacha'], [TL_(15), 'didi'], [TL_(16), 'chaiwala'], [TL_(17), 'kid'], [TL_(18), 'chacha'], [TL_(19), 'lemon'], [K.take, 'didi'], [TL_(21) - .1, 'lemon']].reduce((s, [a, w]) => t >= a ? w : s, 'lemon');       // whom or what the camera is with
      return Object.keys(P).filter(n => P[n].J).map(n => ({ name: n, head: P[n].J.Hc.toArray(), feet: P[n].J.pos.toArray(), key: n === k, r: P[n].G.R, face: P[n].J.F.toArray() })); },
    contacts: t => { seat(t); const h = holder(t); return h && P[h[0]].J ? [{ name: `${h[0]} ${h[1]} ↔ lemon`, a: P[h[0]].J['pa' + h[1]], b: lem.position, max: .05 }] : []; },
    update(ts, tc) { const t = tc, C = camAt(ts); place(ctx, C); town.set({ t, lamps: 1, windows: 1 }); ctx.setShadow({ cx: C[3], cz: C[5], half: 14, dist: 110 });
      seatT = NaN; seat(t); putLemon(ts); const f = near(t), d = Math.hypot(C[0] - f[0], C[1] - f[1], C[2] - f[2]); ctx.setFocus(d, { max: d < 1.2 ? 5 : 3 }); window.NIMBU = { K, P, way, t }; },
    mbMin: t => (t > K.kick && t < K.kick + .8 ? 8 : 4),
  };
  const up = api.update; api.update = (ts, tc) => { try { return up(ts, tc); } catch (e) { throw new Error('film ' + tc.toFixed(2) + ' s: ' + String(e.stack).replace(/http\S*\/episodes\/[^/]+\//g, '').split('\n').slice(0, 5).join(' | ')); } };
  return captionStyle(ctx, L, api);
}
// the bars of the old gate belong to the wall's one mesh: they go, two open wings of our own stand there instead
function openGate(town) { town.updateMatrixWorld(true); const v = V(0, 0, 0); let cut = 0;
  town.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !/plain/.test(o.name)) return; const g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, keep = []; for (let i = 0; i < n; i += 3) { const q = [0, 1, 2].map(k => I ? I.getX(i + k) : i + k), inn = q.every(k => { v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); return v.x > 11.1 && v.x < 12.3 && v.y > .15 && v.y < 1.95 && v.z > -6.3 && v.z < -5.9; }); if (inn) cut++; else keep.push(...q); }
    if (keep.length < n) { o.geometry = g.clone(); o.geometry.setIndex(keep); } });
  if (!cut) throw new Error('nimbu: the gate bars were not found'); }
