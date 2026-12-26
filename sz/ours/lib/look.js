// lib/look.js (Cons & Coins, on the Segment Zero engine): the LOOK PLAN of a film, applied. Copy into an episode with
//   node ../ours/tools/add-ours.mjs <slug>          (puts it at episodes/<slug>/lib/look.js; import it as './lib/look.js')
// The plan is episodes/<slug>/look/plan.json, written by the LOOK PLAN step (pipeline/look.py plan_look): one option per axis (camera move, framing and lens,
// light, body language, pacing) with its numbers, picked from sz/ours/look_library.json by the script's mood and never the same combination as the last films.
// Every option in the library has passed tools/stagecheck.mjs --strict in the look film (sz/ours/tests/look_film): use its numbers, do not invent others.
// Every function is pure in t (the renderer jumps in time).
//   const P = await plan(ctx)                        the plan (look/plan.json), or null
//   const W = await place(ctx, P.light)              the place and its light (a shipped set with one of ITS OWN light states) → { at(x, y, z), dir(x, y, z), yaw, update(t) }
//                                                    the film's own frame: the camera stands on -x and looks to +x, z = right in the picture, y = 0 on the floor (also outdoors)
//   const camAt = camera(P, W, { dur, centre })      t → C: the hook push, then the plan's move, around `centre` (local: where the hands are)
//   const tau = clock(P, dur, beats)                 film time → time of the action: slow, quick, or held back and then fast, never so fast that a hand jumps
//   const B = body(P)                                the body language: B.base(role, S, t), B.gesture(role, S, t, tau, span, o), B.face(role, tau)
import * as THREE from 'three';
import { ss, seg } from '../core/cam.js';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';
import * as AIR from './air.js';
import * as L from '../core/layout.js';

// ── our own light states (never over a state of the same name), after Dio's Hindi reference video: blue-violet evening, pink horizon, warm lamps ──
const N3 = (x, y, z) => new THREE.Vector3(x, y, z).normalize();
const VIOLET = { aoRad: .9, aoStr: .8, bloom: .85, rays: 0, fogH: .02, fogY: 0, fogMax: .34, sat: 1.16, contrast: .74, sharp: .5, expo: 1.5, split: 1, vig: .22, cs: 0, shTint: [.84, .90, 1.20], hiTint: [1.10, .99, .88] };
const OWN = {
  town_violet: { sun: N3(-.9, .30, .22), col: [1.0, .76, .56], I: 3.4, env: .9, fog: ['#7f86c4', .0030, '#cfa0d2'], night: .8, lamps: 1, sky: ['#3b3a9c', '#d3a3d4', '#4a3f6a'], skySun: [.34, .17, .24], clouds: .4, post: VIOLET, shadow: { half: 45, cx: 0, cz: 0, near: 10, far: 220, bias: -.0003, normalBias: .03 },
    puppet: { key: [1.0, .88, .86], amb: [.66, .62, 1.0] }, skyPreset: 'city_evening', hemi: ['#a9b6ff', '#c9a08c', 1.5], label: 'violet evening: pink horizon, blue-violet shadows, warm lamps' },
};
for (const k in OWN) if (!L.STATES[k]) L.STATES[k] = OWN[k];

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;

export async function plan(ctx, url = './look/plan.json') {
  const r = await fetch(new URL(url, document.baseURI)); return r.ok ? r.json() : null;
}

// ── places: shipped sets, each with the mark where a two-person scene has free floor, and the way the camera looks there (world yaw of local +x) ──
// maxH = the highest the camera goes (a ceiling), maxD = the furthest from the hands (a wall): camera() keeps inside, and widens the lens for the metres it lacks
const yawOf = (dx, dz) => Math.atan2(dz, dx);
// the sky of a library state (the state's own preset), its baked light and its weak fill, as world/showcase.js does it
async function skyFill(ctx, st, center) {
  const S = ctx.L.STATES[st], K = S.skyModule ? await import(`../world/${S.skyModule}.js`) : await import('../world/sky_simple.js');
  const sky = await K.build(ctx, S.skyModule ? undefined : { state: 'mid' }), SK = { yard: 'gold', summer: 'summer', grey: 'autumn', hill: 'spring', hillgold: 'gold', dawn: 'dawn', day: 'mid' };
  ctx.setState(st, false, true); sky.set(S.skyPreset || SK[st] || 'mid'); ctx.scene.environment = null; sky.bake(st, S.env); if (sky.setCenter) sky.setCenter(center[0], center[1]);
  const h = S.hemi || ['#c4ccff', '#8a6650', .34]; ctx.scene.add(new THREE.HemisphereLight(h[0], h[1], h[2]));
  return sky;
}
// what the plan adds to a finished scene: dust, shafts and birds of its light, the dark object of its camera move, the rim on the figures. Call it once, after the figures are made
export function finish(ctx, P, W, camAt, centre) {
  const L = P.light.p, K = P.camera.p, a = AIR.air(ctx, W, L.air); if (L.rim) AIR.rim(ctx, L.rim);
  if (K.near) AIR.near(ctx, W, camAt, { ...K.near, t0: K.near.u ? K.near.u * camAt.dur : camAt.lands, centre });
  return a;
}
export const PLACES = {
  kitchen: { mark: [0, 0], yaw: 0, maxH: 2.4, maxD: 6, async build(ctx) { const kit = await (await import('../sets/kitchen.js')).build(ctx); kit.state(); const o = kit.at(0, 0, 0); return { o: [o.x, o.y, o.z], flat: true }; } },
  stone_office: { mark: [.33, 1.11], yaw: yawOf(-2.4, -1.95), open: 1.5, room: [4.4, 5], lintel: 2.4, blocks: true, maxH: 2.3, maxD: 5.6, async build(ctx) { const F = await import('../sets/fort_office.js'), b = await F.build(ctx); ctx.setState('fort_office'); return { o: [b.origin[0], b.origin[1], b.origin[2]], flat: true, update: t => b.update(t) }; } },
  field_lab: { mark: [-.95, .78], yaw: yawOf(-.15, -1), maxH: 2.6, maxD: 6, async build(ctx) { const b = await (await import('../sets/lab.js')).build(ctx); ctx.setState('lab', true); b.fitShadow(true); const K = await import('../sets/lab_kit.js'); return { o: K.ORIGIN, flat: true, update: t => b.update(t) }; } },
  barn_yard: { mark: [.1, -5.9], yaw: yawOf(6.1, 13.6), async build(ctx) { const b = await (await import('../sets/barn.js')).build(ctx); ctx.setState('fort_barn'); return { o: b.origin, update: t => b.update(t) }; } },
  snow_farm: { mark: [-.3, .2], yaw: yawOf(.89, 5.68), async build(ctx, st) { const F = await import('../sets/winter_farm.js'), b = await F.build(ctx); const sky = await skyFill(ctx, st, [F.FARM.x, F.FARM.z]);
    ctx.setShadow({ cx: F.FARM.x, cz: F.FARM.z, half: 28, dist: 110 }); return { o: [F.FARM.x, 0, F.FARM.z], update: t => { b.update(t); sky.update && sky.update(t); } }; } },
  factory_yard: { mark: [4.4, .6], yaw: yawOf(.28, -.96), async build(ctx, st) { await import('../world/states_war.js'); const b = await (await import('../sets/factory_yard.js')).build(ctx); await skyFill(ctx, st, [0, 0]);
    ctx.setShadow({ cx: 4, cz: -4, half: 26, dist: 110 }); return { o: [0, 0, 0], update: t => b.set({ t }) }; } },
  jetty: { mark: [1.2, 12], yaw: yawOf(.12, -1), async build(ctx, st) { const SEA = await import('../sets/sea.js'), W = await SEA.world(ctx, st, { center: [1, 10], half: 22, sunDist: 140, near: .05, shallow: SEA.HARBOUR_SHALLOW, origin: [0, 0] });
    const H = await (await import('../sets/harbour.js')).build(ctx); ctx.scene.add(H.group); W.sea && W.sea.set({ state: st, t: 0 }); return { o: [0, 1.4, 0], floor: 1.4, update: t => { H.set({ t }); W.sea && W.sea.set({ state: st, t }); } }; } },
  desert_pass: { maxD: 8.5, mark: [0, 0], yaw: yawOf(-.22, .97), async build(ctx, st) { const b = await (await import('../sets/desert_cave.js')).build(ctx), { SKY_OF } = await import('../sets/desert_cave_layout.js'), O = b.group.position;
    const fl = await (await import('../sets/desert_flora.js')).build(ctx, { cave: b, origin: O.toArray() }), S = await (await import('../world/skies.js')).build(ctx, { preset: SKY_OF[st], backdrop: true, center: [O.x, O.z] });
    ctx.setState(st, false, true); S.set(SKY_OF[st]); S.bake(st); b.fitShadow(0, 0); return { o: O.toArray(), update: t => { b.update(t); fl.update(t); S.update && S.update(t); } }; } },
  town_square: { mark: [15.2, 5.0], yaw: yawOf(-1, -.32), async build(ctx, st) { const TK = await import('../sets/town_kit.js'), sky = await TK.townSky(ctx, [st]), T = await (await import('../sets/town_square_demo.js')).assemble(ctx); T.set({ after: 1, t: 0 });
    const S = ctx.L.STATES[st], U = sky.U; ctx.setState(st, false, true); sky.set(S.skyPreset || 'gold');
    if (S.skyPreset && U?.zen && U?.hor) { U.zen.value.set(S.sky[0]); U.hor.value.set(S.sky[1]); U.gnd.value.set(S.sky[2]); U.sunCol.value.setRGB(...(S.skySun || [.3, .16, .2])); }      // the state's own colours as they are written: the pack turns them linear twice, which made a pink horizon red
    ctx.setShadow({ cx: 8, cz: 4, half: 30, dist: 160 }); return { o: [0, 0, 0], update: () => {} }; } },
};
// a room smaller than the move: the wall behind the camera is taken away, as on a film stage: every triangle of the set on the camera's side of the plane goes (its shadow with it), only the ceiling
// (above y) and the floor stay, and the floor is laid on toward the camera (room = [x, z] metres of the floor)
// blocks: a wall of single stones is cut between the stones. A stone goes or stays as a whole (its middle decides): cut through, its thin edges hung in the air like bent wires
function wholeStones(g, m, stays) {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, at = i => I ? I.getX(i) : i, up = new Int32Array(P.count).map((_, i) => i), top = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, seen = new Map(), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { const k = `${Math.round(P.getX(i) * 2e3)},${Math.round(P.getY(i) * 2e3)},${Math.round(P.getZ(i) * 2e3)}`; if (seen.has(k)) up[top(i)] = top(seen.get(k)); else seen.set(k, i); }
  for (let i = 0; i < n; i += 3) { up[top(at(i))] = top(at(i + 1)); up[top(at(i + 1))] = top(at(i + 2)); }
  const B = new Map(); for (let i = 0; i < P.count; i++) { const r = top(i); if (!B.has(r)) B.set(r, new THREE.Box3()); B.get(r).expandByPoint(v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld)); }
  const W = new Map(); for (const [r, b] of B) W.set(r, b.getSize(v).length() < 1.5 ? stays(b.getCenter(v)) : null); return i => W.get(top(i));      // null = larger than a stone: cut by triangles
}
function openWall(ctx, plane, y, room, blocks) {
  ctx.scene.updateMatrixWorld(true); const v = new THREE.Vector3(), M = []; ctx.scene.traverse(m => { if (m.isMesh && m.geometry) M.push(m); });
  for (const m of M) {
    if (m.isInstancedMesh) { const A = new THREE.Matrix4(); for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, A); v.setFromMatrixPosition(A).applyMatrix4(m.matrixWorld); if (plane.distanceToPoint(v) < 0) m.setMatrixAt(i, A.makeScale(0, 0, 0)); } m.instanceMatrix.needsUpdate = true; continue; }
    if (m.name === 'floor') { for (const [x, z] of [[1, 0], [0, 1], [1, 1], [-1, 1], [1, -1]]) { const q = m.clone(); q.position.x += x * room[0]; q.position.z += z * room[1]; m.parent.add(q); } continue; }
    const g = m.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count, keep = [], whole = blocks ? wholeStones(g, m, p => p.y > y || plane.distanceToPoint(p) >= -.2) : () => null;
    for (let i = 0; i < n; i += 3) { const k = [0, 1, 2].map(q => I ? I.getX(i + q) : i + q); if (whole(k[0]) ?? k.every(q => v.fromBufferAttribute(P, q).applyMatrix4(m.matrixWorld) && (v.y > y || plane.distanceToPoint(v) >= -.2))) keep.push(...k); }
    if (keep.length < n) { const h = g.clone(); h.setIndex(keep); h.clearGroups(); if (g.groups.length && Array.isArray(m.material)) continue; m.geometry = h; }
  }
}
export async function place(ctx, light) {
  const D = PLACES[light.place]; if (!D) throw new Error(`look: no place ${light.place}; one of ${Object.keys(PLACES).join(', ')}`);
  ctx.setRange(.1, light.far || 4000);
  const b = await D.build(ctx, light.state), c = Math.cos(D.yaw), s = Math.sin(D.yaw), o = new THREE.Vector3(b.o[0] + D.mark[0], b.o[1], b.o[2] + D.mark[1]);
  if (light.fill) ctx.scene.add(new THREE.HemisphereLight(...light.fill));   // a dark state: a weak fill until the picture reads on a phone (tools/lookcheck.mjs: median luma .2)
  if (D.open) openWall(ctx, new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(c, 0, s), new THREE.Vector3(o.x + (1.15 - D.open) * c, 0, o.z + (1.15 - D.open) * s)), o.y + (D.lintel || 99), D.room, D.blocks);
  if (light.dim) { ctx.scene.environmentIntensity *= light.dim; ctx.scene.traverse(l => { if (l.isHemisphereLight || l.isAmbientLight) l.intensity *= light.dim; }); }      // a darker room lets the beams stand out
  if (light.matt) ctx.scene.traverse(m => { if (m.name === 'floor' && m.material?.roughnessMap) { m.material.roughnessMap = null; m.material.roughness = .78; m.material.envMapIntensity = .35; m.material.needsUpdate = true; } });      // no mirror image of the window on the tiles
  ctx.scene.updateMatrixWorld(true);
  // the floor under a local point: the set's own ground, found once per point by a ray (a yard is not flat)
  const memo = new Map(), rc = new THREE.Raycaster(), dn = new THREE.Vector3(0, -1, 0);
  const floorY = (x, z) => { if (b.flat) return o.y; const k = `${x.toFixed(2)},${z.toFixed(2)}`; if (!memo.has(k)) {
    rc.set(new THREE.Vector3(x, o.y + 1.2, z), dn); rc.near = 0; rc.far = 2.4; const M = []; ctx.scene.traverseVisible(m => { if (m.isMesh && !m.isInstancedMesh && m.geometry && !/^figure/.test(m.name)) { const a = Array.isArray(m.material) ? m.material[0] : m.material; if (a && !a.transparent && a.colorWrite !== false && !(a.alphaTest > 0)) M.push(m); } });
    const h = rc.intersectObjects(M, false)[0]; memo.set(k, h ? h.point.y : b.floor ?? o.y); } return memo.get(k); };
  const at = (x, y, z) => { const wx = o.x + x * c - z * s, wz = o.z + x * s + z * c; return new THREE.Vector3(wx, o.y + y, wz); };
  const level = floorY(at(1.2, 0, 0).x, at(1.2, 0, 0).z) - o.y;   // one level floor for the scene: people and crates stand on the height at its middle
  return { at: (x, y, z) => at(x, y + level, z), dir: (x, y, z) => new THREE.Vector3(x * c - z * s, y, x * s + z * c), yaw: D.yaw, level, maxH: D.maxH ?? 99, maxD: D.maxD ?? 14, update: t => b.update && b.update(t), id: light.place };
}

// ── the camera: a framing (distance, height, lens, where it looks) and a move over it. Numbers: plan.framing.p and plan.camera.p ──
//   framing { dist, h, fov, ty, az }   metres from the centre, camera height over the floor, vertical lens angle, height of the look point, side angle (degrees, + = from the right)
//   move    [[u, { d, az, h, ty, z, f }], …]   u = 0 the first frame, then 0-1 over the film from the hook's end (1 s); d, f multiply the framing's distance and lens, the rest adds to it
//   more in a key: yaw, pitch = the lens looks past the action, in degrees (+ = right, up): from the sky down to the street; more in the move (plan.camera.p):
//     smooth: true   one eased curve through all keys instead of even runs (a long flight);  whip: { deg, secs }   the shot begins in a fast turn that lands softly (real motion blur: render with mb)
//     lands: u       the share of the film after which the people are in the picture; camAt.lands = that time in seconds (the film declares it as its establishing time)
//     near: { kind, side, u }   a dark object close to the lens that the camera passes (lib/air.js near)
//   o.wide = a staging that needs more room stands the camera further back; o.follow(t) → { x, y, z, zoom } = the whole view goes along with the action (a climb, a walk, a thing that goes from
//   hand to hand), in metres; zoom = the lens closes in on it by this much
export function camera(P, W, o) {
  const F = { ...P.framing.p }, K = P.camera.p.keys, T0 = o.hook ?? 1.0, dur = o.dur, c = o.centre || [1.15, -.05], mir = o.mirror ? -1 : 1, wide = o.wide ?? 1;
  const ease = { even: u => u, late: u => .9 * u + .1 * u * u, early: u => 1.1 * u - .1 * u * u }[P.pacing?.p?.camera || 'even'];
  // a room too small for the move: the whole move shrinks toward the hands and the lens widens by as much, so the picture keeps its change
  const room = Math.min(1, W.maxD / (F.dist * wide * Math.max(...K.map(k => k[1].d ?? 1))));
  // the arc is not mirrored with the people: every place is proven clear (no cupboard, no wall) for this side of it
  const C = k => { const az = (F.az + (k.az || 0)) * Math.PI / 180, want = F.dist * wide * (k.d ?? 1), d = want * room, z0 = (c[1] + (k.z || 0)) * mir, h = Math.max(.35, Math.min(F.h + (k.h || 0), W.maxH));
    const fov = Math.min(88, 2 * Math.atan(Math.tan(F.fov * (k.f ?? 1) * Math.PI / 360) * want / d) * 180 / Math.PI);
    const p = W.at(c[0] - d * Math.cos(az), h, z0 + d * Math.sin(az)), q = W.at(c[0], F.ty + (k.ty || 0), z0);
    if (k.yaw || k.pitch) { const v = q.clone().sub(p), L = v.length(), a = Math.atan2(v.z, v.x) + (k.yaw || 0) * Math.PI / 180, e = Math.max(-1.45, Math.min(1.45, Math.asin(v.y / L) + (k.pitch || 0) * Math.PI / 180)); q.set(p.x + L * Math.cos(e) * Math.cos(a), p.y + L * Math.sin(e), p.z + L * Math.cos(e) * Math.sin(a)); }
    return [p.x, p.y, p.z, q.x, q.y, q.z, fov]; };
  // between the keys the move runs evenly on its own numbers (an arc stays an arc), distance and lens by equal ratios; the corner between two keys is rounded over .8 s. It never eases to a
  // stop: the film ends in mid-move. Every move changes the picture enough in every 1.5 s of a shot up to 11 s (the pack's camcheck rule: 5 % in distance or 3 % on screen); a longer film gets a new move per shot.
  const V = K.map(([u, k]) => [u < 0 ? 0 : T0 + u * (dur - T0), Math.log(k.d ?? 1), k.az || 0, k.h || 0, k.ty || 0, k.z || 0, Math.log(k.f ?? 1), k.yaw || 0, k.pitch || 0]), M = P.camera.p, N = 9;
  const raw = t => { const x = t <= T0 ? t : T0 + ease((t - T0) / (dur - T0)) * (dur - T0); let i = 0; while (i < V.length - 2 && V[i + 1][0] <= x) i++;
    const a = V[i], b = V[i + 1], u = (x - a[0]) / (b[0] - a[0]); return a.map((v, c) => c === 1 && b[1] < a[1] ? (Math.log(lerp(Math.exp(a[1]), Math.exp(b[1]), u)) + lerp(a[1], b[1], u)) / 2 : v + (b[c] - v) * u); };   // coming nearer: half way between even on screen and even in metres (a little faster toward the end, when people straighten up and draw back)
  // smooth: one curve through every key (monotone per channel, so nothing overshoots); it keeps moving at both ends
  const curve = t => { const n = V.length, x = Math.max(V[0][0], Math.min(V[n - 1][0], t)); let i = 0; while (i < n - 2 && V[i + 1][0] <= x) i++; const h = V[i + 1][0] - V[i][0], u = (x - V[i][0]) / h, u2 = u * u, u3 = u2 * u, g = (j, c) => (V[j + 1][c] - V[j][c]) / (V[j + 1][0] - V[j][0]);
    const m = (j, c) => j === 0 ? g(0, c) : j === n - 1 ? g(n - 2, c) : g(j - 1, c) * g(j, c) <= 0 ? 0 : 2 * g(j - 1, c) * g(j, c) / (g(j - 1, c) + g(j, c));
    return V[i].map((v, c) => c === 0 ? x : (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * h * m(i, c) + (-2 * u3 + 3 * u2) * V[i + 1][c] + (u3 - u2) * h * m(i + 1, c)); };
  const turn = t => M.whip ? M.whip.deg * mir * Math.pow(1 - Math.max(0, Math.min(1, t / M.whip.secs)), 4) : 0;
  const at = t => { let q = new Array(N).fill(0); if (M.smooth) q = curve(t); else for (let i = -4; i <= 4; i++) raw(t + i * .1).forEach((v, c) => { q[c] += v / 9; });
    return C({ d: Math.exp(q[1]), az: q[2], h: q[3], ty: q[4], z: q[5], f: Math.exp(q[6]), yaw: q[7] + turn(t), pitch: q[8] }); };
  at.dur = dur; at.lands = Math.max(M.lands ? T0 + M.lands * (dur - T0) : 0, M.whip ? .45 * M.whip.secs : 0);
  return !o.follow ? at : Object.assign(t => { const c = at(t), f = o.follow(t), m = W.dir(f.x || 0, f.y || 0, f.z || 0); return [c[0] + m.x, c[1] + m.y, c[2] + m.z, c[3] + m.x, c[4] + m.y, c[5] + m.z, f.zoom ? 2 * Math.atan(Math.tan(c[6] * Math.PI / 360) / f.zoom) * 180 / Math.PI : c[6]]; }, { lands: at.lands, dur });
}

// ── pacing: where the action's beats fall in the film. beats = the action's own times (s), plan.pacing.p.at = the same beats as shares of the film ──
export function clock(P, dur, beats) {
  const at = P.pacing?.p?.at; if (!at) return t => t * beats[beats.length - 1] / dur;
  const X = at.map(u => u * dur), Y = beats, n = X.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i]));   // monotone: time never runs back
  return t => { t = clamp(t, X[0], X[n - 1]); let i = 0; while (i < n - 2 && X[i + 1] <= t) i++; const h = X[i + 1] - X[i], u = (t - X[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * Y[i] + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * Y[i + 1] + (u3 - u2) * h * m[i + 1]; };
}

// ── body language: posture, idle sway, the free person's gesture, the faces. Numbers: plan.motion.p ──
//   { crouch, lean, sway, rate, head, wait, after, face: { a: [[tau, name], …], b: … } }   wait / after = gesture of the person who waits / who is done
const GEST = {
  hips: (S, k) => A.over(S, A.hips({ k })),
  pocket: (S, k, o) => A.over(S, A.pocket({ side: o.side, k })),
  point: (S, k, o) => A.over(S, A.point(o.target, { side: o.side, k })),
  wave: (S, k, o) => A.over(S, A.wave(o.t, { side: o.side, k, low: true, hz: 1.7 })),
  salute: (S, k, o) => A.over(S, A.salute(o.u, { side: o.side })),
  tip_hat: (S, k, o) => A.over(S, A.tipHat(o.u, { side: o.side })),
  nod: (S, k, o) => A.over(S, A.nod(o.u, { n: 2, amp: .34 })),
  arms_up: (S, k, o) => A.over(S, A.armsUp(o.u)),
  // a reaction comes up slowly and is held to the end of the film: at its own pace the hands flew 1.2 m in a tenth of a second, and on the way back they brushed the crate
  cheer: (S, k, o) => A.react(S, 'cheer', o.u * .9, 0),      // seen from the side, its near arm crosses the face: only where the person faces the camera
  belly: (S, k, o) => A.over(S, A.laugh(o.t, { k, hz: 2.2, belly: true })),
  gasp: (S, k, o) => A.react(S, 'gasp', o.u * .4, 0),
  none: S => S,
};
// where a free hand rests (motion.idle): an arm that is seen, never a glove under the hem
const IDLE = { hip: { chest: [-.02, .21, -.42], kind: 'fist', palmB: [-.3, -1, 0], poleB: [-.35, 1, .1] }, pocket: { chest: [.13, .13, -.5], kind: 'pocket', poleB: [-.6, 1, -.2] },
  lapel: { chest: [.25, .05, -.14], kind: 'fist', palmB: [-1, 0, 0], poleB: [-.4, .9, -.5] } };
export function body(P) {
  const M = P.motion.p, faces = {};
  for (const r of ['a', 'b']) faces[r] = R6.exprTrack(((M.face || {})[r] || [[0, 'calm']]).map(([t, e]) => [t, e, .25]), r === 'a' ? 1 : 2);
  return {
    idle: IDLE[M.idle || 'hip'],
    base(role, S, t, k = 1) { const w = 2 * Math.PI * (M.rate ?? .4), ph = role === 'a' ? 0 : 1.7, sw = M.sway ?? 0, c = lerp(.972, (M.crouch ?? .972) * (1 - (M.bounce || 0) * (.5 - .5 * Math.cos(w * t + ph))), k);   // k = how much of the posture (0 = upright)
     
      return { ...S, crouch: c, lean: (S.lean || 0) + (M.lean || 0) * k + .35 * sw * Math.sin(w * .5 * t + ph), roll: (S.roll || 0) + .5 * sw * Math.sin(w * .5 * t + ph * 2), head: { ...(S.head || {}), yaw: ((S.head || {}).yaw || 0) + (M.head || 0) * Math.sin(w * .7 * t + ph * 3), pitch: ((S.head || {}).pitch || 0) + (M.chin || 0) } }; },
    // which = 'wait' (before this person holds the prop) or 'after' (once it is done with it); span = [t0, t1] film time
    gesture(which, S, t, span, o) { const g = M[which]; if (!g || g === 'none' || t <= span[0] || t >= span[1]) return S; const u = seg(t, span[0], span[1]), r = Math.min(.45, .3 * (span[1] - span[0]));
      return GEST[g](S, ss(seg(t, span[0], span[0] + r)) * (1 - ss(seg(t, span[1] - r, span[1]))), { ...o, t, u }); },
    face: (role, tau) => faces[role](tau),
  };
}
