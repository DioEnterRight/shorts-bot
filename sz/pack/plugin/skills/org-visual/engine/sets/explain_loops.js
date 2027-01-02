// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/explain_loops.js: EXPLAINER SCENE in the world (no board): "a steel wheel can only grip a gentle slope, so the railway dug loops into the mountain to make its hill half as steep".
// A layer on top of the mountain world (pack sets/portal.js + library sets/alpine_massif.js + sets/alpine_valley.js), built from three parts that each work alone:
//   LINES  glowing routes laid ON the track (axis + lift), never a shortcut through rock: the old line = a bright red straight steep line up Big Hill (V.oldLine from the foot of the climb
//          to sTop), the new line = a turquoise gentle line from the valley through the loop of the second mountain (V.mtn2.path2), the corkscrew loop (W.path) and the track to the
//          station PASS (V.pass.track). Pieces that do not touch are joined by a smooth Hermite link (outside the mountains). Drawn from the low end (k 0-1, brighter head);
//          stretches inside tunnels shine through the rock as a dashed x-ray (only those, not through trees). Thickness: radius r, but never thinner than the angle minAng seen
//          from the camera (stays readable in a wide shot). Additive glow; the target alpha (puppet mask) is kept.
//   SIGNS  two grade boards (default "4.5 %" red and "2.2 %" turquoise): dark plank board on two posts in the snow, snow cap, frame and digits in the line colour with a glow.
//          Each stands beside its line (place u on the line, side, offset), facing across the track turned 30° toward the low end; k 0-1 = it rises out of the snow with a small overshoot.
//   WHEEL  a giant STEEL driving wheelset (bright steel tyres and rims with a polished tread, dark blued spokes, hub and counterweight, red hub cap only; cranks, axle) on a short
//          piece of track (2 rails, ties, chocks) on a snow bank. The bank and track tilt to the grade (exaggerated: angle = atan(grade * ex), ex = 6 → 2.2 % = 7.5°, 4.5 % = 15°).
//          Gentle grade: the wheel grips and rolls uphill. Steep grade: it spins in place (up to 2.5 rev/s), sparks and glow fly from the contact, it shakes and slides back to the chock.
// Units: metres, Y up. Fixed placement in the portal world's coordinates (+X east, +Z south toward the valley; massif face at z = −12): move the camera, not the world.
//
//   const E = await build(ctx, { W, V, ...o })   W = portal build, V = alpine_valley build (same API: oldLine, mtn2, pass, groundY). Without W the module builds the valley itself
//     (alpine_valley builds portal + massif); without the valley library it falls back to the pack portal alone (only the corkscrew loop and the flat hook track).
//   o: { lift (.55), r (.42), minAng (.0017), oldRun (40 m run-up before the foot of the climb), oldSign / newSign: { u, side (+1 = right looking uphill), off, p, yaw },
//        signScale (1), wheelAt: { p (ground point), h (uphill direction: angle from +X toward +Z) }, wheelScale (1.6), ex (6), wheelDur (3 s for prog = 1),
//        text: { old: '4.5 %', neu: '2.2 %' } (board labels), grade: { old: .045, neu: .022 } (wheel slopes used by step()), colors: { old: {…}, neu: {…} } (overrides of COLORS),
//        clear (true: hide instanced trees / boulders between each board and its camera), clearR (4.5 m),
//        routes: { old: [piece], neu: [piece] } with piece = { f(s) → { p }, s0, s1, inside(s), step } (own routes on any world; skips the valley logic) }
//   E.set({ lines, signs, wheel })   (keys left out keep their state)
//     lines: k | { old: k, new: k, glow (1), xray (.6), flow (.35), r, minAng }        k = drawn part of the line 0-1
//     signs: k | { old: k, new: k, face: Vector3 (turns the boards toward a point, e.g. the camera), scale, glow (.9) }
//     wheel: { slope (.022 / .045), grip (0-1 or true / false; default from the slope: grips below 3 %), t (s since the start of the action) or prog (0-1 of wheelDur),
//              k (0 hidden … 1), deg (angle directly), p, h, u0 }
//   E.step(name, k)   the explanation as steps with 0-1 progress (earlier steps complete, later ones hidden): STEPS = old (red line draws) · new (turquoise line draws)
//     · signs (boards rise) · grip (lines off, wheel on the gentle grade rolls uphill) · slip (wheel on the steep grade spins with sparks and slides back).
//   E.old / E.neu: { pts, len, at(u) → { p (line point on the track), d (direction), in } } · E.oldInfo { sClimb, s0, s1 } · E.signs.old / .neu: { root, k, base, yaw }
//   E.wheel: { group, motion(t, slope, grip, u0) → { u, th, slip, g, w }, center() (axle centre), contact(i) (wheel i = 0 / 1 on its rail), end(0 | 1) (low / high end of the track) }
//   E.anchors: { oldFoot, oldTop, newStart, newEnd, loop2, loopCork, oldSign, newSign, wheel } (Vector3, world) · E.cams { wide, drone, oldSign, newSign, wheel, wheelSlip, loop }
//   E.shadows { wide, near(p), loop } (ctx.setShadow windows) · E.W, E.V
// Light and sky: the valley's day, V.setLight('day', 0) (pack state day + world/skies.js snow_day); the lines and boards also read at night (V.setLight('moon')).
// Example: const E = await (await import('./explain_loops.js')).build(ctx); E.V.setLight('day', 0); E.step('new', .6); ctx.setCam(...E.cams.wide.slice(0, 3) …)
// Deterministic (pure functions of time and inputs), no Math.random or Date.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as LT from '../kit/letter.js';
import * as L from '../core/layout.js';
import { sparks as mkSparks } from '../kit/sparks.js';
import { glowSprite } from '../props/express.js';
const { G } = M;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, RT = L.RAIL_TOP;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// ease-out with a small overshoot
const back = (t, c = 1.25) => { t = clamp(t); const u = t - 1; return 1 + (c + 1) * u * u * u + c * u * u; };

// line colours (linear HDR): col = rim, core = centre; hex / light = board colours; text = default board label
export const COLORS = { old: { col: [5.0, .36, .22], core: [7.5, 2.4, 1.6], hex: '#ff3a26', light: '#ff7a5e', text: '4.5 %' },
  neu: { col: [.2, 2.7, 5.0], core: [2.6, 5.8, 7.4], hex: '#2fd2ff', light: '#8eeaff', text: '2.2 %' } };
// grade exaggeration on the wheel's track (2.2 % → 7.5°, 4.5 % → 15.1°)
export const EX = 6;
export const STEPS = ['old', 'new', 'signs', 'grip', 'slip'];

// ── ROUTES: track pieces → one polyline with arc length ─────────────────────────────────────────────────────────────────
// piece of track f(s) from a to b (a > b = against the direction of s) → points { p (rail head on the axis), in (1 = inside a mountain) }
function piece(f, a, b, inside = null, step = 1) {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / step) + 1), out = [];
  for (let i = 0; i < n; i++) { const s = a + (b - a) * i / (n - 1); out.push({ p: f(s).p.clone(), in: inside && inside(s) ? 1 : 0 }); }
  return out;
}
// link (3D Hermite) from the end of the polyline so far (A) to the start of piece B
function link(A, B, step = 1.5) {
  const p0 = A[A.length - 1].p, p1 = B[0].p, d0 = p0.clone().sub(A[Math.max(0, A.length - 4)].p).normalize(), d1 = B[Math.min(B.length - 1, 3)].p.clone().sub(p1).normalize();
  const D = p0.distanceTo(p1), m = D * .9, n = Math.max(2, Math.ceil(D * 1.3 / step)), out = [];
  for (let i = 1; i < n; i++) { const u = i / n, u2 = u * u, u3 = u2 * u;
    out.push({ p: p0.clone().multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(d0, (u3 - 2 * u2 + u) * m).addScaledVector(p1, -2 * u3 + 3 * u2).addScaledVector(d1, (u3 - u2) * m), in: 0, link: 1 }); }
  return out;
}
export function route(pieces) {
  let pts = [];
  for (const P of pieces) { if (!P || !P.length) continue; if (pts.length) { const gap = pts[pts.length - 1].p.distanceTo(P[0].p); if (gap > 1.2) pts = pts.concat(link(pts, P)); } pts = pts.concat(P); }
  const o = []; for (const q of pts) if (!o.length || o[o.length - 1].p.distanceTo(q.p) > .05) o.push(q);
  let s = 0; o.forEach((q, i) => { if (i) s += q.p.distanceTo(o[i - 1].p); q.s = s; });
  const len = s, idx = ss => { let lo = 0, hi = o.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (o[m].s <= ss) lo = m; else hi = m; } return lo; };
  const at = u => { const ss = clamp(u) * len, i = idx(ss), a = o[i], b = o[Math.min(o.length - 1, i + 1)], t = clamp((ss - a.s) / Math.max(1e-6, b.s - a.s));
    return { p: a.p.clone().lerp(b.p, t), d: b.p.clone().sub(a.p).normalize(), in: t < .5 ? a.in : b.in, s: ss }; };
  return { pts: o, len, at };
}
const ownRoute = list => route(list.map(q => piece(q.f, q.s0, q.s1, q.inside, q.step || 1)));
// old line: from a run-up before the foot of the climb (first s from the low end where the grade passes 30 % of its maximum) to sTop
export function oldRoute(V, o = {}, W = null) {
  if (o.routes && o.routes.old) return { r: ownRoute(o.routes.old), sClimb: 0, s0: 0, s1: 0, grade: 0 };
  // without the valley: the flat hook track of the portal
  if (!(V && V.oldLine && V.oldLine.path) && W && W.oldLine) return { r: route([piece(x => ({ p: W.oldLine.at(x) }), -40, 80, null, 1)]), sClimb: -40, s0: -40, s1: 80, grade: 0 };
  const OL = V.oldLine, a = OL.sBottom ?? 0, b = OL.sTop ?? OL.len, sg = Math.sign(b - a) || 1, N = 400, ys = [];
  for (let i = 0; i <= N; i++) ys.push(OL.path(a + (b - a) * i / N).p.y);
  let gmax = 0; const gr = []; for (let i = 0; i < N; i++) { const g = (ys[i + 1] - ys[i]) / (Math.abs(b - a) / N); gr.push(g); gmax = Math.max(gmax, g); }
  let i0 = 0; while (i0 < N - 1 && gr[i0] < gmax * .3) i0++;
  const sClimb = a + (b - a) * i0 / N, s0r = o.oldFrom ?? (sClimb - sg * (o.oldRun ?? 40)), s0 = sg > 0 ? Math.max(a, s0r) : Math.min(a, s0r);
  return { r: route([piece(OL.path, s0, b, null, 1)]), sClimb, s0, s1: b, grade: gmax };
}
// track to PASS: s range (V.pass.range, V.pass.len, else from 0 to the point closest to V.pass.p)
function passRange(P) {
  if (P.range) return P.range; if (P.len != null) return [0, P.len];
  let best = 1e9, sb = 0; for (let s = 0; s <= 2500; s += 2) { const d = P.track(s).p.distanceTo(P.p); if (d < best) { best = d; sb = s; } }
  let lo = Math.max(0, sb - 2), hi = sb + 2; for (let k = 0; k < 30; k++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (P.track(m1).p.distanceTo(P.p) < P.track(m2).p.distanceTo(P.p)) hi = m2; else lo = m1; }
  return [0, (lo + hi) / 2];
}
// new line: valley → loop of the second mountain → (link) → corkscrew loop, ledge, shoulder → track to PASS
export function newRoute(W, V, o = {}) {
  if (o.routes && o.routes.neu) return { r: ownRoute(o.routes.neu), parts: ['own'] };
  V = V || {};
  if (V.newLine && V.newLine.path) { const NL = V.newLine; return { r: route([piece(NL.path, NL.s0 ?? 0, NL.s1 ?? NL.len, NL.inside || null, 1)]), parts: [] }; }
  const list = [], parts = [], M2 = V.mtn2;
  if (M2 && M2.path2) { const SL2 = M2.SL2 ?? 110; list.push(piece(M2.path2, -(o.m2In ?? 50), SL2 + (o.m2Out ?? 40), s => s > 0 && s < SL2, 1)); parts.push('mtn2'); }
  const P = V.pass; let sEnd = W.SL + 130, pt = null;
  if (P && P.track) { const r = passRange(P); if (r[1] - r[0] > 5) { pt = piece(P.track, r[0], r[1], null, 1); const q0 = pt[0].p; let best = 1e9;
    for (let s = W.SL; s < W.SL + 420; s += .5) { const d = W.path(s).p.distanceTo(q0); if (d < best) { best = d; sEnd = s; } } } }
  list.push(piece(W.path, -(o.corkIn ?? 40), sEnd, s => s > 0 && s < W.SL, 1)); parts.push('cork');
  if (pt) { list.push(pt); parts.push('pass'); }
  return { r: route(list), parts, sCorkEnd: sEnd };
}

// ── LINE: tube along the route (axis = route points; radius and lift in the shader) ──────────────────────────────────────
function tubeGeo(pts, NS = 10) {
  const n = pts.length, pos = new Float32Array(n * NS * 3), nor = new Float32Array(n * NS * 3), aS = new Float32Array(n * NS), aIn = new Float32Array(n * NS), idx = [];
  const T = pts.map((q, i) => pts[Math.min(n - 1, i + 1)].p.clone().sub(pts[Math.max(0, i - 1)].p).normalize());
  const N = Math.abs(T[0].y) > .9 ? V3(1, 0, 0) : V3(0, 1, 0); N.addScaledVector(T[0], -N.dot(T[0])).normalize();
  const ax = V3(0, 0, 0), B = V3(0, 0, 0), d = V3(0, 0, 0);
  for (let i = 0; i < n; i++) {
    if (i > 0) { ax.crossVectors(T[i - 1], T[i]); const l = ax.length(); if (l > 1e-7) N.applyAxisAngle(ax.divideScalar(l), Math.atan2(l, T[i - 1].dot(T[i]))); N.addScaledVector(T[i], -N.dot(T[i])).normalize(); }
    B.crossVectors(T[i], N);
    for (let j = 0; j < NS; j++) { const a = j / NS * 2 * PI, k = i * NS + j; d.copy(N).multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a));
      pos[k * 3] = pts[i].p.x; pos[k * 3 + 1] = pts[i].p.y; pos[k * 3 + 2] = pts[i].p.z; nor[k * 3] = d.x; nor[k * 3 + 1] = d.y; nor[k * 3 + 2] = d.z; aS[k] = pts[i].s; aIn[k] = pts[i].in; }
    if (i < n - 1) for (let j = 0; j < NS; j++) { const a = i * NS + j, b = i * NS + (j + 1) % NS, c = a + NS, e = b + NS; idx.push(a, b, c, b, e, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aS', new THREE.BufferAttribute(aS, 1)); g.setAttribute('aIn', new THREE.BufferAttribute(aIn, 1)); g.setIndex(idx); return g;
}
const LINE_VS = `attribute float aS, aIn; uniform float uR, uAng, uScale, uLift; varying float vS, vIn; varying vec3 vN, vV;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.); float d = length(cameraPosition - w.xyz), r = max(uR, d * uAng);
    vec3 n = normalize(mat3(modelMatrix) * normal); w.xyz += vec3(0., max(uLift, r * 1.15), 0.) + n * r * uScale;
    vN = n; vV = normalize(cameraPosition - w.xyz); vS = aS; vIn = aIn; gl_Position = projectionMatrix * viewMatrix * w; }`;
// modes: 0 core, 1 glow around it, 2 x-ray through the rock (only the stretches inside a mountain, dashed)
const LINE_FS = `uniform vec3 uCol, uCore; uniform float uK, uLen, uGain, uTime, uFlow, uMode, uXray; varying float vS, vIn; varying vec3 vN, vV;
  void main(){ float h = uK * uLen, dh = h - vS; if (dh < 0. || uGain <= 0.) discard;
    float f = abs(dot(normalize(vN), normalize(vV))), tip = smoothstep(0., 2.5, dh), head = 1. + 2.2 * exp(-dh / 7.) * (1. - smoothstep(.985, 1., uK));
    float fl = 1. + uFlow * pow(.5 + .5 * sin(vS * .11 - uTime * 2.6), 10.); vec3 c;
    if (uMode < .5) c = mix(uCol, uCore, pow(f, 3.)) * smoothstep(0., .45, f);
    else if (uMode < 1.5) c = uCol * pow(f, 2.2) * .3;
    else c = mix(uCol, uCore, pow(f, 3.)) * smoothstep(0., .45, f) * step(.42, fract(vS / 7.)) * uXray * vIn * .6;
    gl_FragColor = vec4(c * uGain * tip * head * fl, 1.); }`;
const ADD = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
function lineMesh(ctx, parent, R, C, o) {
  const geo = tubeGeo(R.pts), grp = new THREE.Group(); grp.name = 'line'; parent.add(grp);
  const U = { uR: { value: o.r ?? .42 }, uAng: { value: o.minAng ?? .0017 }, uLift: { value: o.lift ?? .55 }, uCol: { value: new THREE.Vector3(...C.col) }, uCore: { value: new THREE.Vector3(...C.core) },
    uK: { value: 0 }, uLen: { value: R.len }, uGain: { value: 1 }, uTime: ctx.U.time, uFlow: { value: .35 }, uXray: { value: .6 } };
  const mk = (mode, scale, extra = {}) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uMode: { value: mode }, uScale: { value: scale } }, vertexShader: LINE_VS, fragmentShader: LINE_FS, ...ADD, ...extra }));
    m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = 6 + mode; grp.add(m); return m; };
  mk(0, 1); mk(1, 3.4); mk(2, 1, { depthFunc: THREE.GreaterDepth });
  return { group: grp, U, route: R };
}

// ── GRADE BOARD: dark plank board, frame and digits in the line colour, glow only on the colour ─────────────────────────────
async function signTex(C, seed) {
  await LT.ready();
  const w = 1100, h = 600, cv = LT.canvas(w, h), c = cv.getContext('2d'), mk = LT.canvas(w, h), g = mk.getContext('2d');
  const txt = { size: 330, maxW: w - 170, seed, wear: .16 };
  LT.planks(c, 0, 0, w, h, { col: '#3b2c20', n: 4, dir: 'h', seed, gap: 4, knots: .4 });
  LT.grime(c, 0, 0, w, h, { a: .32, seed: seed + 2, streaks: 10, stains: 3 });
  LT.frame(c, 26, 26, w - 52, h - 52, { col: C.hex, lw: 18, r: 36, in2: 24, lw2: 5 });
  LT.type(c, C.text, w / 2, h / 2 + 6, { ...txt, fill: C.light, fill2: C.hex, line: '#f6ead0', lw: .028, block: { col: '#110a06', n: 6, dx: .009, dy: .013 }, drop: .55, sheen: .3 });
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  LT.frame(g, 26, 26, w - 52, h - 52, { col: '#9a9a9a', lw: 18, r: 36, in2: 24, lw2: 5 });
  LT.type(g, C.text, w / 2, h / 2 + 6, { ...txt, fill: '#ffffff', line: null, lw: 0, block: null, drop: 0, sheen: 0 });
  return { map: LT.tex(cv), glow: LT.tex(mk) };
}
export const snowMat = () => M.memo('explain_snow', () => new THREE.MeshStandardMaterial({ color: '#eef3fb', roughness: .86, metalness: 0, envMapIntensity: .9 }));
async function makeSign(ctx, C, seed) {
  const T = await signTex(C, seed), BW = 4.4, BH = 2.4, B0 = 2.05;
  const root = new THREE.Group(), rise = new THREE.Group(); root.add(rise); root.name = 'sign ' + C.text;
  const wood = M.timber('#4a382a', { tile: 1.4, worn: .45, seed: 21 }), postM = M.timber('#5a4433', { tile: 1.2, worn: .5, seed: 22 });
  const board = LT.board({ w: BW, h: BH, d: .12, kind: 'rect', r: .05, map: T.map, edge: wood, frame: { w: .08, d: .05, mat: wood },
    face: { emissive: new THREE.Color(C.hex).multiplyScalar(1), emissiveMap: T.glow, emissiveIntensity: .9 }, both: true });
  board.position.set(0, B0 + BH / 2, 0); rise.add(board);
  let faceMat = null; board.traverse(m => { if (m.isMesh && m.material.map === T.map) faceMat = m.material; });
  for (const x of [-BW * .32, BW * .32]) rise.add(G.mesh(G.boxUV(G.rbox(.22, B0 + BH * .85 + .7, .22, .03)), postM, x, (B0 + BH * .85 - .7) / 2, -.17));
  const sm = snowMat(); rise.add(G.mesh(G.rbox(BW + .12, .16, .3, .07), sm, 0, B0 + BH + .07, 0));
  for (const x of [-BW * .32, BW * .32]) rise.add(G.mesh(G.rbox(.26, .1, .26, .05), sm, x, B0 + BH * .85 + .05, -.17));
  const mound = G.mesh(new THREE.SphereGeometry(1, 28, 12, 0, 2 * PI, 0, PI / 2), sm, 0, -.32, -.1); mound.scale.set(BW * .55, .62, 1.05); root.add(mound);
  root.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const S = { root, rise, mat: faceMat, k: 0, base: V3(0, 0, 0), yaw: 0, H: B0 + BH + .3,
    face(p) { const d = p.clone().sub(S.base); S.root.rotation.y = Math.atan2(d.x, d.z); },
    pose() { const k = S.k; S.root.visible = k > 0; S.rise.position.y = -(1 - back(k, 1.1)) * (S.H + .4); S.rise.rotation.z = Math.sin(clamp(k) * PI * 2.2) * .035 * (1 - clamp(k)); } };
  return S;
}

// ── WHEELSET ON A SHORT PIECE OF TRACK (real 4-4-0 dimensions, all scaled by wheelScale) ─────────────────────────────────────
// wheel: radius, tyre, width, rim, hub, spokes, crank, wheel offset on the axle
const WR = .8, WT = .075, WW = .13, RIN = .655, HUB = .17, NSP = 16, CR = .3, ZW = .76, PHI0 = -1.9;
// track: length, tie, rail, rail axis, rail top, chocks
const LR = 8.4, TIE = .16, RAILH = .15, RAILZ = 1.435 / 2 + .036, RTOP = TIE + RAILH, CHX = .28, CHH = .2;
const UMIN = CHX + .17 + Math.sqrt(WR * WR - (WR - CHH) ** 2), UMAX = LR - UMIN;
const toZ = g => g.rotateX(PI / 2);
const latheH = (pts, seg = 64) => G.merge(pts.slice(1).map((p, i) => new THREE.LatheGeometry([pts[i], p].map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg)));
function wheelGeos() {
  const tp = [[WR - WT, -WW / 2], [WR + .03, -WW / 2], [WR + .03, -WW / 2 + .022], [WR + .004, -WW / 2 + .04], [WR, WW / 2 - .012], [WR - .012, WW / 2], [WR - WT, WW / 2]], ts = i => toZ(latheH([tp[i], tp[i + 1]], 96));
  // tyre sides and flange · polished tread (the surface the wheel rolls on)
  const tyre = G.merge([ts(0), ts(1), ts(5)]), tread = G.merge([ts(2), ts(3), ts(4)]);
  // rim: bright steel
  const rim = toZ(latheH([[RIN, -.045], [WR - WT, -.045], [WR - WT, .045], [RIN + .012, .045], [RIN, .033], [RIN, -.045]], 96));
  // blued iron: hub, spokes, counterweight, crank
  const blue = [toZ(latheH([[0, -.075], [HUB, -.075], [HUB, .065], [HUB - .022, .088], [0, .088]], 40))];
  for (let i = 0; i < NSP; i++) blue.push(G.rbox(RIN - HUB + .04, .064, .05, .014).translate((RIN + HUB) / 2, 0, 0).rotateZ((i + .5) / NSP * 2 * PI));
  // counterweight opposite the crank
  const s = new THREE.Shape(); s.absarc(0, 0, RIN + .004, PI - .66, PI + .66, false); s.absarc(0, 0, .43, PI + .66, PI - .66, true); s.closePath();
  blue.push(new THREE.ExtrudeGeometry(s, { depth: .085, bevelEnabled: false, curveSegments: 24 }).translate(0, 0, -.0425));
  blue.push(toZ(new THREE.CylinderGeometry(.11, .11, .12, 28)).translate(CR, 0, .05), G.rbox(CR, .2, .11, .02).translate(CR / 2, 0, .05));
  const steel = [toZ(new THREE.CylinderGeometry(.055, .055, .24, 20)).translate(CR, 0, .16)];
  // hub cap: the only red accent
  const cap = toZ(G.lathe([[0, -.02], [HUB * .62, -.02], [HUB * .56, .014], [HUB * .3, .03], [0, .034]], 28)).translate(0, 0, .1);
  return { tyre, tread, rim, cap, blue: G.merge(blue), steel: G.merge(steel) };
}
// wheel motion (pure function): u = axle position along the track (m from the low end), th = rotation, slip = sparks 0-1, w = angular speed
export function wheelMotion(t, slope = .022, grip = null, u0 = null) {
  const g = grip === true ? 1 : grip === false ? 0 : grip ?? (1 - sst(.028, .036, slope)), tt = Math.max(0, t);
  const ramp = (x, tau) => x - tau * (1 - Math.exp(-x / tau)), start = clamp(u0 ?? lerp(.6, .24, g) * LR, UMIN, UMAX);
  const climb = g * .8 * ramp(tt, .4), slide = (1 - g) * .25 * Math.max(0, tt - .4) ** 2;
  const u = clamp(start + climb - slide, UMIN, UMAX), roll = clamp(start + climb, UMIN, UMAX) - start, spin = (1 - g) * 16 * ramp(tt, .55);
  const w = g * .8 * (1 - Math.exp(-tt / .4)) / WR * (start + climb < UMAX ? 1 : 0) + (1 - g) * 16 * (1 - Math.exp(-tt / .55));
  return { u, th: -(roll / WR + spin), slip: (1 - g) * sst(.08, .5, tt), g, w, shake: (1 - g) * sst(.1, .4, tt) * .006 * Math.sin(tt * 87) };
}
function makeWheelRig(ctx, S, o = {}) {
  const rig = new THREE.Group(); rig.name = 'wheelRig'; rig.scale.setScalar(S);
  const X = { blue: M.memo('explain_blued', () => new THREE.MeshPhysicalMaterial({ color: '#222b3a', metalness: .8, roughness: .36, clearcoat: .5, clearcoatRoughness: .25, envMapIntensity: 1.2 })),
    tyre: M.memo('explain_tyre', () => new THREE.MeshStandardMaterial({ color: '#d3d9e1', metalness: .85, roughness: .26, envMapIntensity: 1.5 })),
    tread: M.memo('explain_tread', () => new THREE.MeshStandardMaterial({ color: '#f2f5f9', metalness: 1, roughness: .07, envMapIntensity: 1.9 })),
    cap: M.paint('#c8202d', { rough: .3, coat: 1, deep: .7 }), steel: M.steel(.32), iron: M.iron(.42),
    head: M.memo('explain_railhead', () => new THREE.MeshStandardMaterial({ color: '#eef2f6', metalness: 1, roughness: .1, envMapIntensity: 1.8 })),
    tie: M.timber('#5a4636', { tile: 1.2, worn: .4, seed: 31 }), chock: M.timber('#7a5838', { tile: .8, worn: .3, seed: 33 }), snow: snowMat() };
  // bank: height field under the track, reshaped when the grade changes
  const NX = 49, NZ = 37, bx = i => -2.5 + i * (LR + 5.5) / (NX - 1), bz = j => -4.4 + j * 8.8 / (NZ - 1), bpos = new Float32Array(NX * NZ * 3), bidx = [];
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) { const a = j * NX + i; bidx.push(a, a + NX, a + 1, a + 1, a + NX, a + NX + 1); }
  const bgeo = new THREE.BufferGeometry(); bgeo.setAttribute('position', new THREE.BufferAttribute(bpos, 3)); bgeo.setIndex(bidx);
  const bank = new THREE.Mesh(bgeo, X.snow); bank.castShadow = bank.receiveShadow = true; rig.add(bank);
  const lump = (x, z) => .05 * (M.fbm(x * .9 + 3.1, z * .9 + 1.7, 3) - .5);
  let lastA = null;
  const shapeBank = a => { if (lastA !== null && Math.abs(a - lastA) < 1e-5) return; lastA = a; const ta = Math.tan(a);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = bx(i), z = bz(j), k = j * NX + i;
      const top = x < 0 ? .02 + x * 1.25 : x > LR ? .02 + LR * ta - (x - LR) * 1.1 : .02 + x * ta;
      let h = top - Math.max(0, Math.abs(z) - 1.55) * 1.05 + lump(x, z); if (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1) h = -.4;
      bpos[k * 3] = x; bpos[k * 3 + 1] = Math.max(-.4, h); bpos[k * 3 + 2] = z; }
    bgeo.attributes.position.needsUpdate = true; bgeo.computeVertexNormals(); bgeo.computeBoundingSphere(); };
  // track: ties, two rails (with a polished head), chocks at both ends
  const track = new THREE.Group(); track.position.y = -.05; rig.add(track);
  const ties = []; for (let x = .35; x < LR - .2; x += .6) ties.push(G.boxUV(G.rbox(.25, TIE, 2.6, .02)).translate(x, TIE / 2, 0));
  // ballast bed under the ties
  track.add(G.mesh(G.merge(ties), X.tie), G.mesh(G.rbox(LR + .3, .16, 3.0, .06), M.matte(L.PAL.ballast[2], .95), LR / 2, -.03, 0));
  const rs = new THREE.Shape(); rs.moveTo(-.066, 0); rs.lineTo(.066, 0); rs.lineTo(.066, .011); rs.lineTo(.012, .03); rs.lineTo(.009, .102); rs.lineTo(.036, .11); rs.lineTo(.036, .142);
  rs.lineTo(-.036, .142); rs.lineTo(-.036, .11); rs.lineTo(-.009, .102); rs.lineTo(-.012, .03); rs.lineTo(-.066, .011); rs.closePath();
  const railG = new THREE.ExtrudeGeometry(rs, { depth: LR, bevelEnabled: false }).rotateY(PI / 2);
  for (const zs of [1, -1]) { track.add(G.mesh(railG, X.iron, 0, TIE, zs * RAILZ)); track.add(G.mesh(G.rbox(LR, .016, .074, .005), X.head, LR / 2, RTOP - .007, zs * RAILZ));
    for (const x of [CHX, LR - CHX]) track.add(G.mesh(G.boxUV(G.rbox(.34, CHH, .22, .03)), X.chock, x, RTOP + CHH / 2, zs * RAILZ)); }
  // wheelset: the axle turns (rotation.z), the second wheel is turned 90° (cranks quartered), a blur disc when it spins fast
  const WG = wheelGeos(), ws = new THREE.Group(), axle = new THREE.Group(); ws.add(axle); track.add(ws);
  const wheel = () => { const w = new THREE.Group(); w.add(G.mesh(WG.blue, X.blue), G.mesh(WG.tyre, X.tyre), G.mesh(WG.rim, X.tyre), G.mesh(WG.tread, X.tread), G.mesh(WG.cap, X.cap), G.mesh(WG.steel, X.steel)); return w; };
  const wa = wheel(), wb = wheel(); wa.position.z = ZW; wb.position.z = -ZW; wb.rotation.set(0, PI, PI / 2); axle.add(wa, wb);
  axle.add(G.mesh(toZ(new THREE.CylinderGeometry(.09, .09, 2 * ZW + .2, 24)), X.iron));
  for (const zs of [1, -1]) axle.add(G.mesh(toZ(new THREE.CylinderGeometry(.13, .13, .1, 24)), X.iron, 0, 0, zs * (ZW - .2)));
  const blurM = ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: '#2a3442', roughness: .4, metalness: .3, transparent: true, opacity: 0, depthWrite: false }));
  const blur = []; for (const zs of [1, -1]) { const d = new THREE.Mesh(new THREE.RingGeometry(HUB * .9, RIN + .01, 56), blurM); d.position.z = zs * (ZW + .095); if (zs < 0) d.rotation.y = PI; ws.add(d); blur.push(d); }
  rig.traverse(m => { if (m.isMesh && m !== bank && !blur.includes(m)) { m.castShadow = true; m.receiveShadow = true; } });
  // sparks and glow at the contact (in world space, not in the rig)
  const sp = [mkSparks(ctx, { n: 180, seed: 7 }), mkSparks(ctx, { n: 180, seed: 11 })], gl = [0, 1].map(() => glowSprite(ctx, { col: [3.4, 1.35, .35], size: 1.1 * S, push: .5, cone: 0 }));
  const tmp = V3(0, 0, 0), tq = new THREE.Quaternion();
  const st = { u: LR / 2, a: 0, slip: 0 }, DUR = o.wheelDur ?? 3;
  const local = (x, y, z) => track.localToWorld(V3(x, y, z));
  const api = { group: rig, track, ws, axle, S,
    center: () => local(st.u, RTOP + WR, 0), contact: i => local(st.u, RTOP, (i ? -1 : 1) * RAILZ), end: i => local(i ? LR : 0, RTOP, 0),
    set(p) { const { slope = .022, grip = null, k = 1, deg = null, u0 = null } = p, t = p.t ?? (p.prog != null ? clamp(p.prog) * DUR : 0); rig.visible = k > 0;
      if (!rig.visible) { sp.forEach(s => s.set({ k: 0 })); gl.forEach(g => g.set(V3(0, -999, 0), 0)); return; }
      rig.scale.setScalar(S * back(k, 1.2));
      const a = deg != null ? deg * PI / 180 : Math.atan(slope * (p.ex ?? o.ex ?? EX)); st.a = a; shapeBank(a); track.rotation.z = a;
      const m = wheelMotion(t, slope, grip, u0); st.u = m.u; st.slip = m.slip;
      ws.position.set(m.u, RTOP + WR + m.shake, 0); axle.rotation.z = PHI0 + m.th;
      blurM.opacity = sst(7, 15, m.w) * .55; blur.forEach(d => { d.visible = blurM.opacity > .01; });
      rig.updateMatrixWorld(true); track.getWorldQuaternion(tq);
      for (let i = 0; i < 2; i++) { const c = api.contact(i), zs = i ? -1 : 1, dir = tmp.set(-1, .42, zs * .2).applyQuaternion(tq).normalize();
        sp[i].set({ pos: c.toArray(), dir: dir.toArray(), k: m.slip * k, spread: .5, speed: 5.5 * Math.sqrt(S), size: 1.1 * S }); gl[i].set(c.clone().addScaledVector(dir, .12 * S), m.slip * (.85 + .15 * Math.sin(t * 53 + i))); }
      return m; },
    motion: wheelMotion, dims: { LR, WR, RTOP, UMIN, UMAX, gauge: 1.435 } };
  return api;
}

// hides instances (trees, boulders) whose base lies within R m (plan view) of the segment board → camera; meshes of the explainer itself are skipped
function clearCorridors(scene, own, list, R) {
  const M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = V3(1, 1, 1), pp = V3(0, 0, 0), w = V3(0, 0, 0), Z = V3(0, 0, 0), mine = new Set();
  own.traverse(m => mine.add(m));
  const near = p => list.some(([a, c]) => { const bx = c[0] - a.x, bz = c[2] - a.z, l2 = bx * bx + bz * bz, t = clamp(((p.x - a.x) * bx + (p.z - a.z) * bz) / Math.max(1e-6, l2));
    return Math.hypot(p.x - a.x - bx * t, p.z - a.z - bz * t) < R; });
  scene.updateMatrixWorld(true);
  scene.traverse(m => { if (!m.isInstancedMesh || mine.has(m)) return; let ch = false;
    for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, M4); M4.decompose(pp, q, sc); if (sc.x === 0) continue; w.copy(pp).applyMatrix4(m.matrixWorld);
      if (near(w)) { M4.compose(pp, q, Z); m.setMatrixAt(i, M4); ch = true; } }
    if (ch) { m.instanceMatrix.needsUpdate = true; if (m.computeBoundingSphere) m.computeBoundingSphere(); } });
}

// ── BUILD ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, o = {}) {
  let { W = null, V = null } = o;
  // no world given: the valley builds portal + massif first; without the valley library only the pack portal
  if (!W && !o.routes) { const VM = await ctx.optional('sets/alpine_valley');
    if (VM) { V = await VM.build(ctx); W = V.W; } else W = await (await import('./portal.js')).build(ctx); }
  const C = { old: { ...COLORS.old, ...(o.colors?.old || {}), text: o.text?.old ?? o.colors?.old?.text ?? COLORS.old.text },
    neu: { ...COLORS.neu, ...(o.colors?.neu || {}), text: o.text?.neu ?? o.colors?.neu?.text ?? COLORS.neu.text } };
  const GR = { old: o.grade?.old ?? .045, neu: o.grade?.neu ?? .022 };
  const group = new THREE.Group(); group.name = 'explain_loops'; ctx.scene.add(group);
  const OI = oldRoute(V, o, W), NI = newRoute(W, V, o), OR = OI.r, NR = NI.r;
  const lines = { old: lineMesh(ctx, group, OR, C.old, o), neu: lineMesh(ctx, group, NR, C.neu, o) };
  const gy = (x, z, fb) => V && V.groundY ? V.groundY(x, z) : W && W.groundY ? W.groundY(x, z) : fb;
  // ── boards ──
  const signScale = o.signScale ?? 1, signs = { old: await makeSign(ctx, C.old, 41), neu: await makeSign(ctx, C.neu, 43) };
  const firstOut = (R, from) => { const P = R.pts; let i = 0; while (i < P.length && P[i].s < from) i++; while (i < P.length && P[i].in) i++; return P[Math.min(i, P.length - 1)].s / R.len; };
  const placeSign = (S, R, q, uDef) => {
    if (q && q.p) { S.base.copy(q.p); S.yaw = q.yaw ?? 0; }
    else { const u = q?.u ?? uDef, a = R.at(u), th = V3(a.d.x, 0, a.d.z).normalize(), right = V3(-th.z, 0, th.x), side = q?.side ?? 1, off = q?.off ?? 7;
      S.base.copy(a.p).addScaledVector(right, side * off); S.base.y = gy(S.base.x, S.base.z, a.p.y - RT);
      const F = right.clone().multiplyScalar(side * Math.cos(PI / 6)).addScaledVector(th, -Math.sin(PI / 6)); S.yaw = q?.yaw ?? Math.atan2(F.x, F.z); }
    S.root.position.copy(S.base); S.root.rotation.y = S.yaw; S.root.scale.setScalar(signScale); group.add(S.root); };
  placeSign(signs.old, OR, o.oldSign, Math.min(.2, 70 / OR.len));
  // board of the new line: on the link between the mountains (if there is one), else on the first stretch outside a mountain after the second mountain's loop
  const lk = NR.pts.findIndex(q => q.link), lkEnd = lk >= 0 ? NR.pts.findIndex((q, i) => i > lk && !q.link) : -1;
  const uNew = lk >= 0 ? lerp(NR.pts[lk].s, NR.pts[lkEnd > 0 ? lkEnd : lk].s, .3) / NR.len : firstOut(NR, NR.len * .25);
  placeSign(signs.neu, NR, o.newSign, uNew);
  // ── wheelset ──
  const WS = o.wheelScale ?? 1.6, wheel = makeWheelRig(ctx, WS, o), wAt = o.wheelAt || {}, wBase = (wAt.p || V3(30, 0, 27)).clone(); let wH = wAt.h ?? 0;
  if (!wAt.p) wBase.y = gy(wBase.x, wBase.z, 0);
  wheel.group.position.copy(wBase); wheel.group.rotation.y = -wH; group.add(wheel.group);
  // ── anchors for the camera ──
  const ctr = (R, fn) => { const c = V3(0, 0, 0); let n = 0; for (const q of R.pts) if (fn(q)) { c.add(q.p); n++; } return n ? c.divideScalar(n) : null; };
  const half = NR.len / 2, anchors = { oldFoot: OR.at(Math.abs(OI.sClimb - OI.s0) / Math.max(1e-6, OR.len)).p, oldTop: OR.at(1).p, newStart: NR.at(0).p, newEnd: NR.at(1).p,
    loop2: ctr(NR, q => q.in && q.s < half), loopCork: ctr(NR, q => q.in && q.s >= half) || ctr(NR, q => q.in), oldSign: signs.old.base.clone(), newSign: signs.neu.base.clone(), wheel: wBase.clone() };
  // ── named cameras [x, y, z, tx, ty, tz, fov] (world) and shadow windows ──
  const sgn = (S, d = 17, h = 3.4) => { const f = V3(Math.sin(S.yaw), 0, Math.cos(S.yaw)); return [...S.base.clone().addScaledVector(f, d).add(V3(0, h, 0)).toArray(), ...S.base.clone().add(V3(0, 3, 0)).toArray(), 48]; };
  const wb = wBase, cams = { wide: [-330, 190, 280, 200, 20, 0, 52], drone: [-150, 330, 420, 120, 0, 0, 45], oldSign: sgn(signs.old), newSign: sgn(signs.neu),
    wheel: [wb.x - 7, wb.y + 4.4, wb.z + 15, wb.x + 6.5, wb.y + 2.2, wb.z - 1, 50], wheelSlip: [wb.x - 7, wb.y + 4.4, wb.z + 15, wb.x + 6.5, wb.y + 2.8, wb.z - 1, 50], loop: [46, 46, 62, -8, 4, -36, 46] };
  // keep the boards readable: hide the instanced trees and boulders standing in the corridor between each board and its camera (o.clear = false keeps them)
  if (o.clear !== false) clearCorridors(ctx.scene, group, [[signs.old.base, cams.oldSign], [signs.neu.base, cams.newSign]], o.clearR ?? 4.5);
  const shadows = { wide: { cx: 180, cz: 20, half: 380, dist: 1100 }, near: p => ({ cx: p.x, cz: p.z, half: 26, dist: 240 }), loop: { cx: 0, cz: -20, half: 90, dist: 400 } };
  function set(p = {}) {
    if (p.lines !== undefined) { const q = typeof p.lines === 'number' ? { old: p.lines, new: p.lines } : p.lines;
      for (const [key, Ln] of [['old', lines.old], ['new', lines.neu]]) { const U = Ln.U, k = q[key] ?? (key === 'new' ? q.neu : undefined) ?? q.k; if (k !== undefined) U.uK.value = clamp(k);
        U.uGain.value = q.glow ?? 1; if (q.xray !== undefined) U.uXray.value = q.xray; if (q.flow !== undefined) U.uFlow.value = q.flow; if (q.r !== undefined) U.uR.value = q.r; if (q.minAng !== undefined) U.uAng.value = q.minAng;
        Ln.group.visible = U.uK.value > 0 && U.uGain.value > 0; } }
    if (p.signs !== undefined) { const q = typeof p.signs === 'number' ? { old: p.signs, new: p.signs } : p.signs;
      for (const [key, S] of [['old', signs.old], ['new', signs.neu]]) { const k = q[key] ?? (key === 'new' ? q.neu : undefined) ?? q.k; if (k !== undefined) S.k = clamp(k);
        S.root.rotation.y = S.yaw; if (q.face) S.face(q.face); if (q.scale) S.root.scale.setScalar(q.scale * signScale); if (q.glow !== undefined && S.mat) S.mat.emissiveIntensity = q.glow; S.pose(); } }
    if (p.wheel !== undefined) { const q = p.wheel || { k: 0 }; if (q.p) { wBase.copy(q.p); wheel.group.position.copy(wBase); } if (q.h != null) { wH = q.h; wheel.group.rotation.y = -wH; } return wheel.set(q); }
  }
  // the explanation as steps with 0-1 progress: earlier steps complete, later ones hidden
  function step(name, k = 1) {
    const i = typeof name === 'number' ? name : STEPS.indexOf(name); k = clamp(k);
    if (i < 3) { set({ lines: { old: i === 0 ? k : 1, new: i === 1 ? k : i > 1 ? 1 : 0 }, signs: i === 2 ? k : 0, wheel: { k: 0 } }); return; }
    set({ lines: 0, signs: 0, wheel: { slope: i === 3 ? GR.neu : GR.old, prog: k, k: 1 } });
  }
  set({ lines: 0, signs: 0, wheel: { k: 0 } });
  const stats = { oldLen: +OR.len.toFixed(1), newLen: +NR.len.toFixed(1), parts: NI.parts, oldGrade: +OI.grade.toFixed(3), sClimb: +OI.sClimb.toFixed(1),
    newIn: NR.pts.filter(q => q.in).length, newLink: NR.pts.filter(q => q.link).length };
  return { group, set, step, old: OR, neu: NR, oldInfo: OI, newInfo: NI, lines, signs, wheel, anchors, cams, shadows, colors: C, grade: GR, stats, W, V };
}
export async function demo(ctx) { return (await import('./explain_loops_demo.js')).demo(ctx); }
