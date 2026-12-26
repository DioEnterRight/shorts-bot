// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/freight.js: FREIGHT TRAINS of an old mountain line: plain sooty black 4-4-0s (props/old_loco.js) at the front and, as pushers, at the rear, all facing the travel
// direction, and freight cars between them: 'box' boxcar (props/car.js) · 'ore' gondola heaped with ore · 'logs' flatcar with chained, snow-capped logs · 'boiler' flatcar with a big
// boiler · 'tank' tank car · 'caboose' red caboose (lit windows, red markers). Brake effects for runaway and braking moments: shoes that press, glow red-hot and throw sparks,
// frost and icicles on cold shoes, sand jets onto the rail, wheel slip with sparks at the rail; working smoke columns (one per engine).
// Same conventions as props/express.js: metres, every vehicle's local frame +X forward, +Y up, y = 0 top of the rail; vehicles sit on path(s) by their two bogie points, couplers closed by iteration.
// Clean PBR 3D (kit/mat.js), small bevels, no outlines, no lettering.
//   const F = await build(ctx, { engines: { front = 1, rear = 0 }, cars = ['box', 'ore', 'logs', 'caboose'], parent, seed = 1 })
//       → { group, set, length, anchors, vehicles, engines, cars, brakes, fx, show, dims }      group must stay at the identity (vehicles are placed in world coordinates)
//   F.set({ s, path, t = 0, v = 0, brake = 0, glow = 0, sparks = 0, sand = 0, frost = 0, slip = 0, smoke = 1, work = 1, cam, night, lamps, headlight, sparkSize = 1, path2, sCut })
//       s    = arc position (m) of the LEAD ENGINE'S PILOT TIP on path(s) → { p: Vector3 rail head on the axis, dir: unit travel direction, up? }; the whole train follows behind it.
//       t    = time (s): fire flicker, smoke, sparks, sand and wheel slip are pure functions of it.    v = speed (m/s): smoke trails back.
//       brake 0–1 shoes pressed · glow 0–1 shoes, tyre rims and halos red-hot (heat ramp: .5 cherry red, 1 orange) · sparks 0–1 spark showers at the shoes (the 32 nearest to cam,
//       default ctx.camera.position: SET THE CAMERA FIRST) · sand 0–1 (or [per engine]) sand jets from the four sand pipes of an engine onto the rail + sand on the rail ·
//       frost 0–1 white crust and icicles on the cold shoes · slip 0–1 (or [per engine]) drivers spin faster than the train moves (+30 rad/s · slip) with sparks at the rail; use ≥ 12
//       motion-blur subframes so the spokes smear · smoke = density of the working exhaust · work 0–1 how hard the engines pull (column speed) · night / lamps / headlight default to
//       ctx.U.night / ctx.U.lamps (only the lead engine's headlight burns).
//       path2 + sCut: the train split between two paths (e.g. a cut hidden inside a tunnel): vehicles whose front coupler lies at s ≥ sCut follow path, the first one below sCut and all
//       behind it follow path2, exactly where the whole train on path2 would put them (no jump when a car crosses the cut or when path2 is dropped).
//   F.length = lead pilot tip → rear-most coupler (m, couplers closed, straight track). Tail arc position ≈ s − length.
//   anchors (world, from the last set): front() pilot tip · tail() rear coupler · stack(i) · cabWindow(i, 'N' | 'S') = props/old_loco.js win() (for leanOut) · cabFloor(i) ·
//       frame(k) → { X, Y, Z, O } of vehicle k (index into vehicles or its name: 'e0', 't0' engine / tender of engine 0 …, 'c0' … cars) · wheel(k, i = 0) = rail contact of axle i ·
//       shoe(k, i = 0, side = 1) = centre of the brake shoe of braked wheel i (side +1 = +Z) · car(i) = frame of car i.
//   vehicles = [{ name, kind, group, d: { xa, xb, xF, xR }, engine? (props/old_loco.js instance) }] in train order; engines = old_loco instances; fx = { sparks, sand, smoke[] }.
//   F.show(on) hides or shows the train with all its effects.
// Also exported for other trains: KINDS (car dimensions), HEAVY (a 14-car heavy consist), heat(k) (hot-iron colour ramp), LOCO_WHEELS / CAR_WHEELS (braked wheel lists),
//   brakes(ctx) (shoe rigs: add(group, wheels, { beam }), set({ brake, glow, frost }), points('shoe' | 'rail', { cam, max })), sparks(ctx, { n, max, seed }) (multi-emitter sparks),
//   sand(ctx, { n, max, seed }) (multi-stream sand jets).
// demo(ctx): world/showcase.js sheet of a short train (lead engine, box, ore, logs, boiler, tank, caboose, rear pusher) on a straight track. t = 0–3 sheet angles (state hill),
//   4–6 light strip (yard, grey, moon); then a heavy train (2 engines + HEAVY) in a yard 40 m behind it, on snow, at night (moon): 7 drivers close with glowing shoes and sparks,
//   8 the heavy train from the front, 9 heavy cars close (tank, ore, boiler); 10 caboose and rear pusher of the short train (moon), 11 sand jets onto the rail (hill),
//   12 frost and icicles on a cold car truck (day), 13 wheel slip with sparks at the rail (moon; motion blur only in a film render).
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import * as OL from './old_loco.js';
import * as CAR from './car.js';
import { plume } from '../kit/steam.js';
import { additive } from '../kit/light.js';
import { LC, chain, grime, glowSprite } from './express.js';
const { THREE, G } = M;
const PI = Math.PI, TAU = PI * 2, V = (x, y, z) => new THREE.Vector3(x, y, z), SS = [1, -1], clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ZW = L.GAUGE / 2 + .0425;   // wheel centre plane (z)
const D_ENG = { xa: LC.PILC, xb: LC.DRVC, xF: LC.FRONT, xR: LC.CPL }, D_TEN = { xa: LC.TRK[0], xb: LC.TRK[1], xF: LC.CPL, xR: LC.REAR };
const hh = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };

// ── heat ramp (JS and GLSL agree) ────────────────────────────────────────────────────────────────────────────────────────────────
const HEAT = [[0, [0, 0, 0]], [.25, [.22, .014, .004]], [.5, [.85, .055, .01]], [.75, [1.7, .3, .035]], [1, [2.9, .9, .16]]];
export function heat(k, out = new THREE.Color()) { k = clamp(k);
  for (let i = 1; i < HEAT.length; i++) if (k <= HEAT[i][0]) { const [a, A] = HEAT[i - 1], [b, B] = HEAT[i], u = (k - a) / (b - a); return out.setRGB(A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u, A[2] + (B[2] - A[2]) * u); }
  return out.setRGB(...HEAT[HEAT.length - 1][1]); }
const HEAT_GLSL = `vec3 heat(float k){ k = clamp(k, 0., 1.); vec3 c0 = vec3(0.), c1 = vec3(.22, .014, .004), c2 = vec3(.85, .055, .01), c3 = vec3(1.7, .3, .035), c4 = vec3(2.9, .9, .16);
  if (k < .25) return mix(c0, c1, k / .25); if (k < .5) return mix(c1, c2, (k - .25) / .25); if (k < .75) return mix(c2, c3, (k - .5) / .25); return mix(c3, c4, (k - .75) / .25); }`;

// ── wheel lists ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export const LOCO_WHEELS = {
  engine: [{ x: .15, r: .8, side: -1, z: ZW, w: .13, t: .075, top: 1.08, drv: true }, { x: -2.30, r: .8, side: 1, z: ZW, w: .13, t: .075, top: 1.08, drv: true }],
  tender: [-5.15, -8.15].flatMap(tx => [{ x: tx + .72, r: .42, side: -1, z: ZW, w: .11, t: .05, top: .62 }, { x: tx - .72, r: .42, side: 1, z: ZW, w: .11, t: .05, top: .62 }]) };
export const CAR_WHEELS = (xt = [3.05, -3.05], axb = .72, r = .42) => xt.flatMap(tx => [{ x: tx + axb, r, side: -1, z: ZW, w: .11, t: .05, top: .62 }, { x: tx - axb, r, side: 1, z: ZW, w: .11, t: .05, top: .62 }]);

// ── geometry helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
function sector(ri, ro, a0, a1, wd, seg = 10) { const S = new THREE.Shape(); S.moveTo(ro * Math.cos(a0), ro * Math.sin(a0)); S.absarc(0, 0, ro, a0, a1, false);
  S.lineTo(ri * Math.cos(a1), ri * Math.sin(a1)); S.absarc(0, 0, ri, a1, a0, true); S.closePath(); return new THREE.ExtrudeGeometry(S, { depth: wd, bevelEnabled: false, curveSegments: seg }).translate(0, 0, -wd / 2); }
function barV(a, b, w, d) { const dir = b.clone().sub(a), len = Math.max(dir.length(), 1e-3); dir.normalize(); const up = Math.abs(dir.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = dir.clone().cross(up).normalize(), y = z.clone().cross(dir);
  return G.rbox(len, w, d, .006, 1).applyMatrix4(new THREE.Matrix4().makeBasis(dir, y, z).setPosition(a.clone().add(b).multiplyScalar(.5))); }
// non-indexed, no uv, constant aPush (and aRoot) → every piece merges with every other
function tag(g, push, root = null) { g = g.index ? g.toNonIndexed() : g; if (g.attributes.uv) g.deleteAttribute('uv'); if (g.attributes.uv1) g.deleteAttribute('uv1'); const n = g.attributes.position.count, pa = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) pa.set(push, i * 3); g.setAttribute('aPush', new THREE.BufferAttribute(pa, 3)); if (root !== null) g.setAttribute('aRoot', new THREE.BufferAttribute(new Float32Array(n).fill(root), 1)); return g; }

// rig geometry for a wheel list (vehicle frame); memoised by the list
const RIGS = new Map();
function rigGeo(wheels, beam) {
  const key = JSON.stringify([wheels, beam]); if (RIGS.has(key)) return RIGS.get(key);
  const shoe = [], frost = [], ice = [], hp = [], hk = [], halo = [], spark = [], rail = [];
  let ic = 0; const icicle = (x, y, z, push, k = 1) => { const L = (.05 + .12 * hh(ic, 1)) * k, r = .01 + .012 * hh(ic, 2); ic++; ice.push(tag(new THREE.ConeGeometry(r, L, 6, 1).rotateX(PI).translate(x, y - L / 2, z), push, y)); };
  for (const w of wheels) {
    const a = clamp(.36 / w.r, .3, .8), pc = w.side < 0 ? PI + .2 : -.2, cy = w.r, push = [Math.cos(pc), Math.sin(pc), 0], wd = Math.min(.1, w.w * .85);
    const pe = w.side < 0 ? pc + a / 2 : pc - a / 2, rad = r => V(w.x + r * Math.cos(pc), cy + r * Math.sin(pc), 0), hc = rad(w.r + .11);
    for (const s of [1, -1]) { const zc = s * w.z;
      // shoe (arc block on the tread), head behind it, hanger up to the frame
      shoe.push(tag(sector(w.r + .004, w.r + .075, pc - a / 2, pc + a / 2, wd).translate(w.x, cy, zc), push), tag(G.rbox(.07, a * w.r * .55, .085, .01, 1).rotateZ(pc).translate(hc.x, hc.y, zc), push));
      if (w.top > hc.y + .05) shoe.push(tag(barV(V(hc.x, hc.y, zc), V(hc.x, w.top, zc), .045, .035), push));
      frost.push(tag(sector(w.r + .001, w.r + .087, pc - a / 2 - .035, pc + a / 2 + .035, wd + .018).translate(w.x, cy, zc), push), tag(G.rbox(.088, a * w.r * .55 + .02, .1, .012, 1).rotateZ(pc).translate(hc.x, hc.y, zc), push));
      if (w.top > hc.y + .05) frost.push(tag(barV(V(hc.x, hc.y, zc), V(hc.x, w.top, zc), .058, .048), push));
      const lo = V(w.x + (w.r + .075) * Math.cos(pe), cy + (w.r + .075) * Math.sin(pe), zc); icicle(lo.x, lo.y + .01, zc + .02 * s, push, .8); icicle(hc.x, hc.y - .04, zc - .02 * s, push); icicle(hc.x + .03, hc.y - .04, zc + .025 * s, push, .6);
      // hot rim: tread band + outer tyre face, heat falls off with the angle from the shoe
      const N = 28, band = (r0, r1, z0, z1, face) => { for (let i = 0; i < N; i++) { const f0 = pc - 1.35 + 2.7 * i / N, f1 = pc - 1.35 + 2.7 * (i + 1) / N, k0 = Math.exp(-(((f0 - pc) / .55) ** 2)), k1 = Math.exp(-(((f1 - pc) / .55) ** 2));
          const P = (r, f, z) => [w.x + r * Math.cos(f), cy + r * Math.sin(f), z], q = face ? [P(r0, f0, z0), P(r1, f0, z0), P(r1, f1, z0), P(r0, f1, z0)] : [P(r0, f0, z0), P(r0, f0, z1), P(r0, f1, z1), P(r0, f1, z0)], kk = [k0, k0, k1, k1];
          for (const j of [0, 1, 2, 0, 2, 3]) { hp.push(...q[j]); hk.push(kk[j] * (face && (j === 0 || j === 3) ? .55 : 1)); } } };
      band(w.r + .004, 0, zc - w.w / 2, zc + w.w / 2, false); band(w.r - w.t - .01, w.r + .004, zc + s * (w.w / 2 + .004), 0, true);
      halo.push(V(w.x + (w.r + .03) * Math.cos(pc), cy + (w.r + .03) * Math.sin(pc), zc + s * .07));
      spark.push({ p: V(w.x + w.r * Math.cos(pe), cy + w.r * Math.sin(pe), zc + s * .03), d: V(-.75, -.42, s * .55).normalize() });
      if (w.drv) rail.push({ p: V(w.x, .03, zc), d: V(-1, .3, s * .1).normalize() }); }
    if (beam) { const b0 = V(hc.x, hc.y, -w.z + .05), b1 = V(hc.x, hc.y, w.z - .05); shoe.push(tag(barV(b0, b1, .07, .07), push)); frost.push(tag(barV(b0, b1, .085, .085), push));
      for (const z of [-.45, -.12, .2, .5]) icicle(hc.x, hc.y - .035, z, push, .9); }
  }
  const hot = new THREE.BufferGeometry(); hot.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hot.setAttribute('aHeat', new THREE.Float32BufferAttribute(hk, 1));
  const r = { shoe: G.merge(shoe), frost: G.merge(frost), ice: G.merge(ice), hot, halo, spark, rail }; RIGS.set(key, r); return r;
}

const PUSH_V = ['attribute vec3 aPush; uniform float uGap;\n', '#include <begin_vertex>\n transformed += aPush * uGap;'];
const NOISE3 = `float fh(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float fn3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(fh(i), fh(i + vec3(1, 0, 0)), f.x), mix(fh(i + vec3(0, 1, 0)), fh(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(fh(i + vec3(0, 0, 1)), fh(i + vec3(1, 0, 1)), f.x), mix(fh(i + vec3(0, 1, 1)), fh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`;
const quad = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

// ═══ BRAKES ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export function brakes(ctx, { haloMax = 640 } = {}) {
  const U = { uGap: { value: .035 }, uGlow: { value: 0 }, uFrost: { value: 0 } };
  const shoe = new THREE.MeshStandardMaterial({ color: '#3a3430', roughness: .74, metalness: .5, envMapIntensity: .8, emissive: new THREE.Color(0, 0, 0) });
  shoe.onBeforeCompile = sh => { sh.uniforms.uGap = U.uGap; sh.vertexShader = PUSH_V[0] + sh.vertexShader.replace('#include <begin_vertex>', PUSH_V[1]); }; shoe.customProgramCacheKey = () => 'freight_shoe';
  const frost = new THREE.MeshStandardMaterial({ color: '#eef6ff', roughness: .55, metalness: 0, envMapIntensity: 1.3 });
  frost.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uGap: U.uGap, uFrost: U.uFrost });
    sh.vertexShader = PUSH_V[0] + 'varying vec3 vFP;\n' + sh.vertexShader.replace('#include <begin_vertex>', PUSH_V[1] + '\n vFP = position;');
    sh.fragmentShader = 'uniform float uFrost; varying vec3 vFP;\n' + NOISE3 + '\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float fz = fn3(vFP * 26.) * .62 + fn3(vFP * 71.) * .38; if (fz > uFrost * 1.15 - .08) discard; diffuseColor.rgb *= .86 + .3 * fn3(vFP * 140.);`); };
  frost.customProgramCacheKey = () => 'freight_frost';
  const ice = new THREE.MeshPhysicalMaterial({ color: '#dcefff', roughness: .14, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.8 });
  ice.onBeforeCompile = sh => { Object.assign(sh.uniforms, { uGap: U.uGap, uFrost: U.uFrost });
    sh.vertexShader = 'attribute float aRoot; uniform float uFrost;\n' + PUSH_V[0] + sh.vertexShader.replace('#include <begin_vertex>', PUSH_V[1] + '\n transformed.y = aRoot + (transformed.y - aRoot) * clamp(uFrost * 1.5 - .4, 0., 1.);'); };
  ice.customProgramCacheKey = () => 'freight_ice';
  const hot = additive(new THREE.ShaderMaterial({ uniforms: { uGlow: U.uGlow }, side: THREE.DoubleSide,
    vertexShader: 'attribute float aHeat; varying float vH; void main(){ vH = aHeat; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uGlow; varying float vH; ${HEAT_GLSL} void main(){ float k = uGlow * vH; gl_FragColor = vec4(heat(k) * .6 * smoothstep(.05, .3, k), 1.); }` }));
  // halos: soft additive discs at every shoe, pushed toward the camera so the wheel does not cut them (read from afar, feed the bloom)
  const hg = quad(), hpA = new THREE.InstancedBufferAttribute(new Float32Array(haloMax * 3), 3); hpA.setUsage(THREE.DynamicDrawUsage); hg.setAttribute('aP', hpA); hg.instanceCount = 0;
  const HU = { uGlow: U.uGlow, uS: { value: .42 } };
  const halo = new THREE.Mesh(hg, additive(new THREE.ShaderMaterial({ uniforms: HU, side: THREE.DoubleSide,
    vertexShader: `attribute vec3 aP; uniform float uS; varying vec2 vUv; void main(){ vec3 tc = cameraPosition - aP; float d = max(length(tc), 1e-3); float pu = min(.45, d * .5); vec3 c = aP + tc / d * pu;
      vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * uS * (1. - pu / d) * 2.; gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; }`,
    fragmentShader: `uniform float uGlow; varying vec2 vUv; ${HEAT_GLSL} void main(){ float r2 = dot(vUv, vUv); if (r2 > 1.) discard; float a = (exp(-r2 * 4.) * .35 + exp(-r2 * 22.) * .5) * smoothstep(1., .5, r2);
      gl_FragColor = vec4(heat(uGlow * .92) * a * .55 * smoothstep(.15, .5, uGlow), 1.); }` })));
  halo.frustumCulled = false; halo.renderOrder = 9; halo.visible = false; ctx.scene.add(halo);
  const rigs = [], tmp = new THREE.Vector3();
  const api = { U, mats: { shoe, frost, ice, hot }, rigs, halo,
    add(group, wheels, { beam = false } = {}) { const R = rigGeo(wheels, beam), m = { shoe: G.mesh(R.shoe, shoe), frost: G.mesh(R.frost, frost), ice: G.mesh(R.ice, ice), hot: new THREE.Mesh(R.hot, hot) };
      m.frost.castShadow = false; m.ice.castShadow = false; m.hot.castShadow = m.hot.receiveShadow = false; m.hot.renderOrder = 8; m.hot.frustumCulled = false;
      for (const k in m) { m[k].name = 'freight_brake_' + k; group.add(m[k]); } const rig = { group, R, m, on: true }; rigs.push(rig); return rig; },
    set({ brake = 1, glow = 0, frost: fr = 0 } = {}) { U.uGap.value = (1 - clamp(brake)) * .035; U.uGlow.value = clamp(glow); U.uFrost.value = clamp(fr); heat(glow * .95, shoe.emissive);
      let n = 0; for (const rg of rigs) { const on = rg.on && rg.group.visible; rg.m.hot.visible = on && glow > .01; rg.m.frost.visible = rg.m.ice.visible = on && fr > .01;
        if (on && glow > .05) for (const p of rg.R.halo) { if (n >= haloMax) break; tmp.copy(p).applyMatrix4(rg.group.matrixWorld); hpA.setXYZ(n++, tmp.x, tmp.y, tmp.z); } }
      hg.instanceCount = n; hpA.needsUpdate = true; halo.visible = n > 0; },
    points(kind = 'shoe', { cam = ctx.camera.position, max = 32 } = {}) { const out = [];
      for (const rg of rigs) { if (!rg.on || !rg.group.visible) continue; const mw = rg.group.matrixWorld;
        for (const q of (kind === 'rail' ? rg.R.rail : rg.R.spark)) { const p = q.p.clone().applyMatrix4(mw), d = q.d.clone().transformDirection(mw), dist = cam ? p.distanceTo(cam) : 10; out.push({ p, d, w: 1 / (1 + (dist / 14) ** 2), g: rg.group }); } }
      out.sort((a, b) => b.w - a.w); return out.slice(0, max); },
    show(on) { for (const rg of rigs) rg.on = !!on; if (!on) halo.visible = false; } };
  return api;
}

// ═══ SPARKS (multi-emitter version of kit/sparks.js) ═══════════════════════════════════════════════════════════════════════════
export function sparks(ctx, { n = 2000, max = 32, seed = 5 } = {}) {
  const g = quad(), a = new Float32Array(n * 4), e = new Float32Array(n * 2), R = M.rng(seed * 9301 + 49297);
  for (let i = 0; i < n; i++) { a.set([R(), R(), R(), R()], i * 4); e.set([R(), R()], i * 2); }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aE', new THREE.InstancedBufferAttribute(e, 2)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uN: { value: 0 }, uP: { value: Array.from({ length: max }, () => V(0, -999, 0)) }, uD: { value: Array.from({ length: max }, () => new THREE.Vector4(-1, 0, 0, 0)) },
    uC: { value: new Float32Array(max) }, uSpread: { value: .5 }, uSpeed: { value: 6 }, uSize: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide,
    vertexShader: `#define MAXE ${max}
      attribute vec4 aS; attribute vec2 aE; uniform float uTime, uSpread, uSpeed, uSize; uniform int uN; uniform vec3 uP[MAXE]; uniform vec4 uD[MAXE]; uniform float uC[MAXE]; varying float vA; varying vec2 vUv;
      void main(){ int id = 0; for (int i = 0; i < MAXE; i++) { if (i >= uN) break; id = i; if (aE.x <= uC[i]) break; }
        vec3 P = uP[id]; vec4 D = uD[id]; float k = uN > 0 ? D.w : 0.;
        float life = .28 + aS.y * .38, ph = fract(uTime / life + aS.x + float(id) * .137), age = ph * life;
        vec3 d = normalize(D.xyz), s1 = normalize(cross(d, abs(d.y) > .95 ? vec3(1., 0., 0.) : vec3(0., 1., 0.))), s2 = cross(s1, d); float ang = aS.z * 6.283, rr = sqrt(aS.w) * uSpread;
        vec3 v = normalize(d + (s1 * cos(ang) + s2 * sin(ang)) * rr) * uSpeed * (.45 + aS.w * .9);
        vec3 p = P + v * age + vec3(0., -9.8, 0.) * age * age * .5, vel = v + vec3(0., -9.8, 0.) * age;
        vec4 mv = viewMatrix * vec4(p, 1.), mv2 = viewMatrix * vec4(p + normalize(vel) * (.05 + .22 * (1. - ph)) * uSize, 1.); vec2 ax = mv2.xy - mv.xy, nx = normalize(vec2(-ax.y, ax.x) + 1e-5) * .011 * uSize;
        mv.xy += ax * (position.x + .5) + nx * position.y * 2.; gl_Position = projectionMatrix * mv; vUv = position.xy + .5; vA = k * step(aE.y, k + .001) * pow(1. - ph, 1.6); }`,
    fragmentShader: `varying float vA; varying vec2 vUv; void main(){ float e = smoothstep(0., .3, vUv.y) * smoothstep(1., .7, vUv.y) * smoothstep(0., .15, vUv.x); vec3 c = mix(vec3(3.2, 1.2, .25), vec3(4.5, 3.6, 1.6), vUv.x); gl_FragColor = vec4(c * vA * e, 1.); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 8; mesh.visible = false; ctx.scene.add(mesh);
  return { mesh, U, set({ emitters = [], speed = 6, spread = .5, size = 1 } = {}) {
    const list = emitters.filter(q => (q.k ?? 1) > .005).slice(0, max); let tot = 0; for (const q of list) tot += (q.k ?? 1) * (q.w ?? 1);
    let acc = 0; list.forEach((q, i) => { acc += (q.k ?? 1) * (q.w ?? 1) / (tot || 1); U.uP.value[i].copy(q.p); U.uD.value[i].set(q.d.x, q.d.y, q.d.z, clamp(q.k ?? 1)); U.uC.value[i] = i === list.length - 1 ? 1.001 : acc; });
    U.uN.value = list.length; U.uSpeed.value = speed; U.uSpread.value = spread; U.uSize.value = size; mesh.visible = list.length > 0; } };
}

// ═══ SAND (multi-stream version of kit/steam.js sandStream) ═══════════════════════════════════════════════════════════════════
export function sand(ctx, { n = 1500, max = 16, seed = 3, col = [1.5, 1.25, .85] } = {}) {
  const g = quad(), a = new Float32Array(n * 4), e = new Float32Array(n * 3), R = M.rng(seed * 104729 + 7);
  for (let i = 0; i < n; i++) { a.set([R(), R(), R(), R()], i * 4); e.set([R(), R(), R()], i * 3); }
  g.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aE', new THREE.InstancedBufferAttribute(e, 3)); g.instanceCount = n;
  const U = { uTime: ctx.U.time, uN: { value: 0 }, uA: { value: Array.from({ length: max }, () => V(0, -999, 0)) }, uB: { value: Array.from({ length: max }, () => V(0, -999, 0)) },
    uK: { value: new Float32Array(max) }, uC: { value: new Float32Array(max) }, uCol: { value: new THREE.Color(...col) }, uSun: { value: ctx.sunDir } };
  const mat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `#define MAXS ${max}
      attribute vec4 aS; attribute vec3 aE; uniform float uTime; uniform int uN; uniform vec3 uA[MAXS], uB[MAXS]; uniform float uK[MAXS], uC[MAXS]; varying vec2 vUv; varying float vA, vDust; varying vec3 vW;
      void main(){ int id = 0; for (int i = 0; i < MAXS; i++) { if (i >= uN) break; id = i; if (aE.x <= uC[i]) break; }
        vec3 A = uA[id], B = uB[id]; float k = uN > 0 ? uK[id] : 0., dust = step(aE.y, .16), size; vec3 p;
        if (dust < .5) { float T = sqrt(2. * max(A.y - B.y, .03) / 9.81), ph = fract(uTime / max(T, .06) * .5 + aS.x); p = mix(A, B, ph); p.y = A.y - (A.y - B.y) * ph * ph;
          float wd = .035 * (.4 + ph * 1.6); p += vec3(aS.y - .5, (aS.z - .5) * .4, aS.z - .5) * wd; size = .017 + aS.w * .02; vA = k * step(aE.z, k * 1.05) * (.95 - ph * .2); }
        else { float ph = fract(uTime / 1.5 + aS.x); vec3 hd = normalize(B - A + vec3(0., .0001, 0.)); hd.y = 0.;
          p = B + vec3(aS.y - .5, 0., aS.z - .5) * .16 * (1. + ph * 2.) + vec3(0., .02 + ph * .2, 0.) + hd * ph * .25; size = .06 + ph * .22; vA = k * .42 * (1. - ph) * smoothstep(0., .12, ph); }
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * size * 2.; gl_Position = projectionMatrix * mv; vUv = position.xy * 2.; vDust = dust; vW = p; }`,
    fragmentShader: `precision highp float; uniform vec3 uCol, uSun; varying vec2 vUv; varying float vA, vDust; varying vec3 vW;
      void main(){ float r = length(vUv); if (r > 1.) discard; float a = (vDust > .5 ? pow(smoothstep(1., 0., r), 1.5) : smoothstep(1., .35, r)) * vA; if (a < .01) discard;
        vec3 Vv = normalize(vW - cameraPosition); float bk = pow(max(dot(Vv, normalize(uSun)), 0.), 3.); gl_FragColor = vec4(uCol * (vDust > .5 ? .62 : .58 + bk * 1.6), a); }` }));
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.visible = false; ctx.scene.add(mesh);
  return { mesh, U, set({ streams = [] } = {}) { const list = streams.filter(q => (q.k ?? 1) > .005).slice(0, max), m = list.length;
    list.forEach((q, i) => { U.uA.value[i].copy(q.a); U.uB.value[i].copy(q.b); U.uK.value[i] = clamp(q.k ?? 1); U.uC.value[i] = i === m - 1 ? 1.001 : (i + 1) / m; });
    U.uN.value = m; mesh.visible = m > 0; } };
}

const FLOOR = 1.26, CY = .92, RT = .42, AXB = .72, HW = 1.3;   // car floor top, coupler height, wheel radius, half axle base, half body width
// car kinds: body half length HL, truck centres ±xt, coupler face xF
export const KINDS = { box: { xt: 3.05, xF: 4.9 }, ore: { HL: 4.1, xt: 2.75, xF: 4.42 }, logs: { HL: 4.6, xt: 3.15, xF: 4.92 }, boiler: { HL: 4.6, xt: 3.15, xF: 4.92 },
  tank: { HL: 4.4, xt: 3.0, xF: 4.72 }, caboose: { HL: 3.7, PL: .85, xt: 2.55, xF: 4.85 } };
export const HEAVY = ['ore', 'logs', 'ore', 'boiler', 'tank', 'ore', 'logs', 'ore', 'tank', 'boiler', 'ore', 'logs', 'ore', 'caboose'];   // a long heavy train: 2 engines at the front + these 14 cars

// ── geometry helpers ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
const rb = (w, h, d, r = .012) => G.rbox(w, h, d, r, 1);
const toX = g => g.rotateZ(-PI / 2), toZ = g => g.rotateX(PI / 2);
const cyl = (r, h, seg = 20, open = false) => new THREE.CylinderGeometry(r, r, h, seg, 1, open);
const lathe = (pts, seg = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)), seg);
const latheH = (pts, seg = 40) => G.merge(pts.slice(1).map((p, i) => lathe([pts[i], p], seg)));
const bar = (a, b, w, d = w) => { const A = V(...a), B = V(...b), dir = B.clone().sub(A), len = dir.length(); dir.normalize(); const up = Math.abs(dir.y) > .95 ? V(1, 0, 0) : V(0, 1, 0), z = dir.clone().cross(up).normalize(), y = z.clone().cross(dir);
  return rb(len, w, d, Math.min(.006, w / 3)).applyMatrix4(new THREE.Matrix4().makeBasis(dir, y, z).setPosition(A.add(B).multiplyScalar(.5))); };
const tube = (pts, r, seg = 6) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', .5), Math.max(8, pts.length * 6), r, seg, false);
const vcol = (g, c) => { g = g.index ? g.toNonIndexed() : g; const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); if (g.attributes.uv) g.deleteAttribute('uv'); return g; };

const fm = () => M.memo('freight_mats', () => ({
  dark: M.paint('#17181c', { rough: .5, coat: .3 }), iron: M.iron(.55), steel: M.steel(.4), chain: M.iron(.4),
  sill: M.timber('#4a3a2e', { worn: .55, seed: 71 }), deck: M.wood({ col: '#7d6a55', boards: 8, tile: 2.0, worn: .6, seed: 72, gap: .035 }),
  gond: M.wood({ col: '#6a5646', boards: 6, tile: 1.4, worn: .6, painted: .55, paintCol: '#5b3c2e', seed: 73, gap: .03 }),
  ore: new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .9, metalness: .05, flatShading: true, envMapIntensity: .8 }),
  snow: M.matte('#eef3fb', .82), bark: M.wood({ col: '#5d4535', boards: 5, tile: 1.1, worn: .35, seed: 70, gap: .06 }), ends: M.matte('#cfae80', .8),
  boiler: grime(M.paint('#6e665c', { rough: .55, coat: .2, deep: .9 }), { rust: .55, soot: .2, seed: 15 }),
  tank: grime(M.paint('#1d1e23', { rough: .38, coat: .6, coatRough: .15, deep: 1 }), { rust: .18, soot: .35, seed: 17 }),
  cabo: M.wood({ col: '#8d7a66', boards: 8, tile: .9, painted: .92, paintCol: '#a3281c', worn: .35, seed: 61, gap: .035 }), roof: M.paint('#2b2421', { rough: .7, coat: .1, deep: 1 }),
  trim: M.paint('#e7dcc3', { rough: .5, coat: .3, deep: .95 }), brass: M.brass(.3),
  win: new THREE.MeshStandardMaterial({ color: '#2a2219', roughness: .3, emissive: new THREE.Color(1, .6, .28), emissiveIntensity: 0 }),
  red: new THREE.MeshStandardMaterial({ color: '#5a0a08', roughness: .3, emissive: new THREE.Color(1, .06, .03), emissiveIntensity: 0 }),
  sand: M.sandMat() }));

// ── shared underframe: centre sill, side and end sills, couplers, two arch-bar trucks with plate wheels (axle groups 'freight_axle') ──
let WHEEL = null;
function wheelPair() {
  if (WHEEL) return WHEEL; const R = RT, w = .11, t = .05, rimIn = .32, hubR = .09;
  const tyre = toZ(latheH([[R - t, -w / 2], [R + .03, -w / 2], [R + .03, -w / 2 + .022], [R + .004, -w / 2 + .04], [R, w / 2 - .012], [R - .012, w / 2], [R - t, w / 2]], 48));
  const centre = G.merge([toZ(latheH([[rimIn, -.045], [R - t, -.045], [R - t, .045], [rimIn + .012, .045], [rimIn, .033], [rimIn, -.045]], 48)), toZ(latheH([[0, -.07], [hubR, -.07], [hubR, .06], [hubR - .02, .082], [0, .082]], 24)),
    toZ(latheH([[hubR - .01, -.018], [rimIn + .01, -.018], [rimIn + .01, .018], [hubR - .01, .018]], 40))]);
  const pair = g => G.merge([g.clone().translate(0, 0, ZW), g.clone().rotateY(PI).translate(0, 0, -ZW)]);
  return WHEEL = { centre: G.merge([pair(centre), toZ(cyl(.055, 2 * ZW, 12))]), steel: pair(tyre) };
}
function underframe(add, { HL, xt, xF, end = HL }) {
  add('dark', rb(2 * HL, .3, .36).translate(0, 1.0, 0));
  for (const s of SS) { add('sill', G.boxUV(rb(2 * HL, .24, .12)).translate(0, 1.12, s * (HW - .06)), G.boxUV(rb(.22, .3, 2 * HW + .02)).translate(s * (end - .11), 1.1, 0));
    const cl = xF - end - .1; add('iron', rb(cl, .17, .24, .02).translate(s * (end + cl / 2), CY, 0), rb(.16, .26, .32, .02).translate(s * (xF - .08), CY, 0), rb(.06, .3, .4, .01).translate(s * (end + .03), CY, 0));
  }
  for (const tx of [xt, -xt]) { add('dark', rb(.32, .3, 1.9, .02).translate(tx, .62, 0), cyl(.15, .2, 16).translate(tx, .85, 0), rb(1.1, .06, 1.7, .01).translate(tx, .44, 0));
    for (const s of SS) { const z = s * .94;
      add('dark', bar([tx - 1.02, .42, z], [tx - .55, .68, z], .06, .07), bar([tx - .55, .68, z], [tx + .55, .68, z], .06, .07), bar([tx + .55, .68, z], [tx + 1.02, .42, z], .06, .07),
        bar([tx - 1.0, .3, z], [tx + 1.0, .3, z], .05, .06), rb(.22, .27, .14, .02).translate(tx + AXB, RT, z), rb(.22, .27, .14, .02).translate(tx - AXB, RT, z), rb(.3, .22, .12, .02).translate(tx, .5, z));
      for (const dx of [-.1, .1]) add('steel', cyl(.05, .16, 10).translate(tx + dx, .5, z * 1.0)); } }
}
function axles(group, xt) { const wp = wheelPair(), K = fm(), list = [];
  for (const tx of [xt, -xt]) for (const ax of [AXB, -AXB]) { const a = new THREE.Group(); a.name = 'freight_axle'; a.position.set(tx + ax, RT, 0); a.add(G.mesh(wp.centre, K.dark), G.mesh(wp.steel, K.steel)); group.add(a); list.push(a); }
  return list; }
function finish(group, parts) { const K = fm(); for (const k in parts) { const m = G.mesh(G.merge(parts[k]), K[k]); m.name = 'freight_' + k; if (k === 'win' || k === 'red') m.castShadow = false; group.add(m); } }

// ── car bodies ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
function buildKind(kind, seed = 1) {
  const D = KINDS[kind], { HL, xt, xF } = D, group = new THREE.Group(), parts = {}, add = (k, ...g) => (parts[k] ||= []).push(...g), R = M.rng(seed * 131 + 7), lamps = [];
  group.name = 'freight_' + kind;
  if (kind === 'caboose') underframe(add, { HL: HL + D.PL, xt, xF, end: HL + D.PL }); else underframe(add, D);
  const deck = (hl = HL) => add('deck', G.boxUV(rb(2 * hl, .08, 2 * HW, .01), { swap: true }).translate(0, FLOOR - .04, 0));
  if (kind === 'ore') {
    // gondola: planked sides with iron straps, heaped ore (flat-shaded lumps) with a little snow
    deck(); const H = .82;
    for (const s of SS) { add('gond', G.boxUV(rb(2 * HL, H, .08, .01), { swap: true }).translate(0, FLOOR + H / 2, s * (HW - .04)), G.boxUV(rb(.08, H, 2 * HW - .16, .01), { swap: true }).translate(s * (HL - .04), FLOOR + H / 2, 0));
      add('dark', rb(2 * HL + .04, .06, .14, .01).translate(0, FLOOR + H + .02, s * (HW - .04)), rb(.14, .06, 2 * HW, .01).translate(s * (HL - .04), FLOOR + H + .02, 0));
      for (let x = -HL + .35; x <= HL - .3; x += .9) add('iron', rb(.07, H + .1, .025, .006).translate(x, FLOOR + H / 2 - .05, s * (HW + .006))); }
    const top = FLOOR + H, hi = (x, z) => top - .12 + .78 * Math.pow(Math.max(0, 1 - (x / (HL - .2)) ** 2), .6) * Math.pow(Math.max(0, 1 - (z / (HW - .15)) ** 2), .55);
    const fill = new THREE.PlaneGeometry(2 * HL - .2, 2 * HW - .2, 24, 8).rotateX(-PI / 2), P = fill.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, hi(P.getX(i), P.getZ(i)) - .12); fill.computeVertexNormals();
    add('ore', vcol(fill, [.2, .17, .15])); const C = [[.34, .27, .23], [.42, .3, .22], [.3, .29, .28], [.38, .33, .28]];
    for (let x = -HL + .35; x < HL - .3; x += .36) for (let z = -HW + .32; z < HW - .3; z += .38) { const jx = x + (R() - .5) * .22, jz = z + (R() - .5) * .22, r = .16 + R() * .16, c = C[Math.floor(R() * 4)], k = .8 + R() * .4;
      const g = new THREE.IcosahedronGeometry(r, 0).scale(1, .7 + R() * .3, 1).rotateX(R() * 3).rotateY(R() * 3).translate(jx, hi(jx, jz) - r * .25, jz); add('ore', vcol(g, [c[0] * k, c[1] * k, c[2] * k]));
      if (R() < .22 && hi(jx, jz) > top + .3) add('snow', new THREE.SphereGeometry(r * .8, 8, 5, 0, PI * 2, 0, PI / 2).scale(1, .32, 1).translate(jx, hi(jx, jz) + r * .3, jz)); }
  } else if (kind === 'logs') {
    deck(); for (const s of SS) for (const x of [-3.7, -1.25, 1.25, 3.7]) add('sill', G.boxUV(rb(.13, 1.72, .13, .01)).translate(x, FLOOR + .86, s * 1.25)), add('iron', rb(.2, .16, .18, .01).translate(x, FLOOR - .1, s * 1.25));
    const rows = [[-.93, -.31, .31, .93], [-.62, 0, .62], [-.31, .31]];
    rows.forEach((row, j) => row.forEach((z, i) => { const r = .28 + R() * .05, len = 8.5 + (R() - .5) * .4, x0 = (R() - .5) * .25, y = FLOOR + .3 + j * .52;
      add('bark', toX(cyl(r, len, 14, true)).translate(x0, y, z)); for (const s of SS) add('ends', new THREE.CircleGeometry(r, 14).rotateY(s * PI / 2).translate(x0 + s * len / 2, y, z));
      if (j === 2 || (j === 1 && i !== 1)) add('snow', toX(new THREE.CylinderGeometry(r * 1.03, r * 1.03, len * .92, 12, 1, true, 3 * PI / 2 - .85, 1.7)).translate(x0, y + .02, z)); }));
    for (const x of [-2.4, 2.4]) add('chain', tube([[x, FLOOR + .05, -1.3], [x, FLOOR + .62, -1.3], [x, FLOOR + 1.1, -1.08], [x, FLOOR + 1.64, -.55], [x, FLOOR + 1.72, 0], [x, FLOOR + 1.64, .55], [x, FLOOR + 1.1, 1.08], [x, FLOOR + .62, 1.3], [x, FLOOR + .05, 1.3]], .02));
  } else if (kind === 'boiler') {
    deck(); const by = FLOOR + .3 + .98, BL = 6.3;
    for (const x of [-2.1, 2.1]) add('sill', G.boxUV(rb(.45, .42, 2.3, .02)).translate(x, FLOOR + .2, 0));
    add('boiler', toX(cyl(1.0, BL, 40, true)).translate(.2, by, 0), toX(latheH([[0, 0], [.6, .02], [1.0, .1]], 40)).rotateY(PI).translate(.2 - BL / 2 - .1, by, 0), toX(cyl(1.0, .04, 40)).translate(.2 + BL / 2, by, 0),
      toX(cyl(1.05, .5, 40, true)).translate(.2 + BL / 2 - .25, by, 0), cyl(.32, .34, 24).translate(.9, by + 1.1, 0), cyl(.38, .05, 24).translate(.9, by + 1.28, 0), cyl(.12, .5, 12).translate(-1.4, by + 1.15, 0));
    for (let x = -2.6; x <= 3.0; x += 1.15) add('dark', new THREE.TorusGeometry(1.005, .022, 6, 48).rotateY(PI / 2).translate(x, by, 0));
    add('dark', new THREE.TorusGeometry(1.07, .03, 6, 48).rotateY(PI / 2).translate(.2 + BL / 2, by, 0));
    for (const x of [-1.5, 1.6]) add('chain', tube([[x, FLOOR + .05, -1.3], [x, by - .4, -1.18], [x, by + .5, -.92], [x, by + 1.02, -.2], [x, by + 1.02, .2], [x, by + .5, .92], [x, by - .4, 1.18], [x, FLOOR + .05, 1.3]], .02));
    add('snow', new THREE.CylinderGeometry(1.02, 1.02, BL * .9, 16, 1, true, 3 * PI / 2 - .6, 1.2).rotateZ(-PI / 2).translate(.2, by + .02, 0));
  } else if (kind === 'tank') {
    const ty = FLOOR + .3 + 1.05, TL = 7.3;
    for (const s of SS) add('deck', G.boxUV(rb(2 * HL, .06, .42, .01), { swap: true }).translate(0, FLOOR + .02, s * 1.08));
    for (const x of [-2.6, 2.6]) add('sill', G.boxUV(rb(.4, .42, 1.9, .02)).translate(x, FLOOR + .2, 0));
    add('tank', toX(cyl(1.05, TL, 40, true)).translate(0, ty, 0)); for (const s of SS) add('tank', toX(latheH([[0, .28], [.55, .24], [.9, .13], [1.05, 0]], 40)).rotateY(s > 0 ? 0 : PI).translate(s * TL / 2, ty, 0));
    add('tank', cyl(.56, .55, 28).translate(0, ty + 1.2, 0), latheH([[.6, 0], [.6, .05], [.45, .14], [0, .2]], 28).translate(0, ty + 1.47, 0));
    add('dark', cyl(.08, .2, 10).translate(.25, ty + 1.72, 0)); for (const x of [-2.6, 2.6]) add('dark', new THREE.TorusGeometry(1.06, .03, 6, 48).rotateY(PI / 2).translate(x, ty, 0));
    for (const s of SS) { add('iron', tube([[-TL / 2 + .3, ty + .1, s * 1.18], [TL / 2 - .3, ty + .1, s * 1.18]], .018)); for (let x = -3.2; x <= 3.3; x += 1.6) add('iron', bar([x, FLOOR + .05, s * 1.18], [x, ty + .1, s * 1.18], .03)); }
    add('iron', bar([.75, FLOOR + .05, 1.0], [.45, ty + 1.15, .55], .03), bar([.75, FLOOR + .05, .6], [.45, ty + 1.15, .15], .03));
    for (let i = 1; i < 9; i++) { const u = i / 9; add('iron', bar([.75 - .3 * u, FLOOR + .05 + (ty + 1.1 - FLOOR) * u, 1.0 - .45 * u], [.75 - .3 * u, FLOOR + .05 + (ty + 1.1 - FLOOR) * u, .6 - .45 * u], .022)); }
    add('snow', new THREE.CylinderGeometry(1.07, 1.07, TL * .86, 16, 1, true, 3 * PI / 2 - .5, 1.0).rotateZ(-PI / 2).translate(0, ty + .02, 0));
  } else if (kind === 'caboose') {
    const WT = 3.3, PL = D.PL; deck(HL + PL);
    for (const s of SS) { add('cabo', G.boxUV(rb(2 * HL, WT - FLOOR, .07, .01)).translate(0, (WT + FLOOR) / 2, s * (HW - .035)), G.boxUV(rb(.07, WT - FLOOR, 2 * HW - .14, .01)).translate(s * (HL - .035), (WT + FLOOR) / 2, 0));
      for (const x of [-2.3, -.9, .9, 2.3]) { add('win', new THREE.PlaneGeometry(.5, .62).translate(0, 0, 0).rotateY(s > 0 ? 0 : PI).translate(x, 2.42, s * (HW + .004)));
        add('trim', rb(.62, .07, .04).translate(x, 2.79, s * (HW + .01)), rb(.62, .07, .04).translate(x, 2.06, s * (HW + .01)), rb(.06, .8, .04).translate(x - .3, 2.42, s * (HW + .01)), rb(.06, .8, .04).translate(x + .3, 2.42, s * (HW + .01))); }
      add('win', new THREE.PlaneGeometry(.42, .55).rotateY(s * PI / 2).translate(s * (HL + .004), 2.45, 0)); add('trim', rb(.04, 2.05, .9).translate(s * (HL + .02), FLOOR + 1.03, 0));
      add('dark', rb(.05, 1.95, .78).translate(s * (HL + .03), FLOOR + 1.0, 0));
      // platform railing, posts, steps
      const xe = s * (HL + PL - .06); for (const z of [-1.22, 1.22]) add('iron', bar([xe, FLOOR, z], [xe, FLOOR + 1.0, z], .045), bar([s * (HL + .05), FLOOR + 1.0, z], [xe, FLOOR + 1.0, z], .035), bar([xe, FLOOR + 1.0, z], [xe, FLOOR + 1.0, z * .45], .035),
        bar([s * (HL + .06), FLOOR, z], [s * (HL + .06), WT - .2, z], .04), rb(.36, .04, .5, .01).translate(s * (HL + PL - .25), .62, z), rb(.36, .04, .5, .01).translate(s * (HL + PL - .25), .95, z));
      add('dark', rb(.25, .2, .22, .02).translate(s * (HL + PL - .05), 2.35, s * 1.05)); }
    add('roof', G.boxUV(rb(2 * HL + .35, .12, 2 * HW + .3, .03)).translate(0, WT + .06, 0));
    const CH = .95, CW = 1.9, CL = 2.1; add('cabo', G.boxUV(rb(CL, CH, CW, .01)).translate(0, WT + .12 + CH / 2, 0)); add('roof', G.boxUV(rb(CL + .35, .1, CW + .3, .03)).translate(0, WT + .12 + CH + .05, 0));
    for (const s of SS) { for (const x of [-.5, .5]) add('win', new THREE.PlaneGeometry(.5, .42).rotateY(s > 0 ? 0 : PI).translate(x, WT + .12 + CH * .55, s * (CW / 2 + .004)));
      add('win', new THREE.PlaneGeometry(.6, .4).rotateY(s * PI / 2).translate(s * (CL / 2 + .004), WT + .12 + CH * .55, 0)); }
    add('iron', cyl(.075, .9, 12).translate(-1.55, WT + .5, .55), cyl(.12, .08, 12).translate(-1.55, WT + .96, .55));
    add('snow', G.boxUV(rb(2 * HL + .2, .06, 2 * HW + .1, .03)).translate(0, WT + .14, 0));
    for (const z of [-1.05, 1.05]) { add('red', new THREE.CircleGeometry(.07, 16).rotateY(-PI / 2).translate(-(HL + PL - .05) - .13, 2.35, z)); lamps.push(V(-(HL + PL) - .2, 2.35, z)); }
  }
  finish(group, parts);
  const ax = axles(group, xt);
  return { group, d: { xa: xt, xb: -xt, xF, xR: -xF }, wheels: CAR_WHEELS([xt, -xt]), lamps, ax };
}
const proto = (ctx, kind, seed) => M.memo('freight_proto_' + kind + '_' + seed, () => kind === 'box' ? CAR.build(ctx, { parent: null, seed }).then(C => ({ group: C.group, d: { xa: 3.05, xb: -3.05, xF: C.dims.L / 2, xR: -C.dims.L / 2 }, wheels: CAR_WHEELS([3.05, -3.05]), lamps: [] }))
  : Promise.resolve(buildKind(kind, seed)));

// ═══ BUILD ═══
export async function build(ctx, o = {}) {
  const ef = o.engines?.front ?? 1, er = o.engines?.rear ?? 0, kinds = o.cars ?? ['box', 'ore', 'logs', 'caboose'], seed = o.seed ?? 1;
  const group = new THREE.Group(); group.name = 'freight'; (o.parent || ctx.scene).add(group);
  const brk = brakes(ctx), vehicles = [], engines = [], cars = [], smokes = [], tails = [];
  const addEngine = async () => { const O = await OL.build(ctx, { parent: group }), i = engines.length; engines.push(O);
    if (i > 0) for (const n of ['cab_fireLight', 'cab_lampLight']) { const l = O.cab.group.getObjectByName(n); if (l) l.visible = false; }   // one warm cab light per train is enough (shader light count)
    const ax = { pilot: [], tender: [] }; for (const c of O.engine.children) if (c.isGroup && Math.abs(c.position.y - .38) < .01) ax.pilot.push(c); for (const c of O.tender.children) if (c.isGroup && Math.abs(c.position.y - .42) < .01) ax.tender.push(c);
    brk.add(O.engine, LOCO_WHEELS.engine); brk.add(O.tender, LOCO_WHEELS.tender);
    // sand on the rails under and behind the drivers (seen while sanding)
    const sg = []; for (const s of SS) sg.push(rb(3.9, .014, .075, .005).translate(-1.3, .006, s * .7525), rb(.4, .05, .2, .02).translate(.36, .012, s * .7525), rb(.4, .05, .2, .02).translate(-2.08, .012, s * .7525));
    const sm = G.mesh(G.merge(sg), fm().sand); sm.name = 'freight_railSand'; sm.castShadow = false; sm.visible = false; O.engine.add(sm);
    smokes.push(plume(ctx, { n: 64, life: 11, r0: .4, r1: 6.0, spread: .5, wind: [.45, .1, .22], lit: [.42, .44, .52], dark: [.05, .05, .07], dens: 0, back: .9, seed: 40 + i * 3 }));
    vehicles.push({ name: 'e' + i, kind: 'engine', group: O.engine, d: D_ENG, engine: O, ax, railSand: sm }, { name: 't' + i, kind: 'tender', group: O.tender, d: D_TEN, engine: O }); };
  for (let i = 0; i < ef; i++) await addEngine();
  for (let i = 0; i < kinds.length; i++) { const P = await proto(ctx, kinds[i], kinds[i] === 'box' ? 4201 + (i % 3) * 7 : 1 + (i % 2)), g = P.group.clone(true); g.name = 'freight_car' + i + '_' + kinds[i]; group.add(g);
    const ax = []; g.traverse(q => { if (q.name === 'freight_axle' || q.name === 'car_axle') ax.push(q); });
    brk.add(g, P.wheels, { beam: true }); const vh = { name: 'c' + i, kind: kinds[i], group: g, d: P.d, ax }; vehicles.push(vh); cars.push(vh);
    for (const lp of P.lamps) tails.push({ g: glowSprite(ctx, { col: [1, .08, .05], size: .5, push: .25, cone: 1.2 }), p: lp, car: vh }); }
  for (let i = 0; i < er; i++) await addEngine();
  const spk = sparks(ctx, { n: 2400, max: 32, seed: seed + 1 }), snd = sand(ctx, { max: 16, seed: seed + 2 }), K = fm();
  const length = vehicles.reduce((a, v) => a + v.d.xF - v.d.xR, 0), frames = {}, tip = sA => sA + (LC.FRONT - LC.PILC);
  let vis = true;
  function set({ s = 0, path, path2 = null, sCut = 0, t = 0, v = 0, brake = 0, glow = 0, sparks: sk = 0, sand: sd = 0, frost = 0, slip = 0, smoke = 1, work = 1, cam = null, night = null, lamps = null, headlight = null, sparkSize = 1 } = {}) {
    if (!path || !vis) return;
    const ng = night ?? ctx.U.night.value, lp = lamps ?? ctx.U.lamps.value, hl = headlight ?? .6 * Math.max(lp, ng), per = (a, i) => Array.isArray(a) ? (a[i] ?? 0) : a;
    // path2: a first pass chains the whole train on path2 and records every vehicle's coupler target, so the rear part sits exactly where the whole train on path2 would put it
    const rec = [];
    if (path2) { let tg = null, c = s, i2 = 0;
      for (let k = 0; k < vehicles.length; k++) { const vh = vehicles[k]; if (vh.kind === 'tender') continue; rec[k] = { tgt: tg, sc: c };
        if (vh.kind === 'engine') { const O = vh.engine, i = i2++; let sA = s - (LC.FRONT - LC.PILC); if (tg) sA = chain(path2, O.engine, D_ENG, tg, c).sA;
          O.set({ s: tip(sA), path: path2, t: t + i * .37, smoke: .3 * smoke, fire: 1, lamp: ng, headlight: i === 0 ? hl : 0 });
          tg = O.tender.localToWorld(V(LC.REAR, 0, 0)); c = sA - (LC.PILC - LC.REAR); continue; }
        const r = chain(path2, vh.group, vh.d, tg, c); tg = r.rear; c = r.sRear; } }
    let tgt = null, sc = s, ei = 0, pf = path;
    for (let k = 0; k < vehicles.length; k++) { const vh = vehicles[k];
      if (vh.kind === 'tender') continue;
      if (path2 && pf === path && tgt && sc < sCut) { pf = path2; tgt = rec[k].tgt.clone(); sc = rec[k].sc; }
      if (vh.kind === 'engine') { const O = vh.engine, i = ei++; let sA = s - (LC.FRONT - LC.PILC); if (tgt) sA = chain(pf, O.engine, D_ENG, tgt, sc).sA;
        // drivers turn with the train plus the slip spin; pilot and tender wheels roll
        const sl = clamp(per(slip, i));
        O.set({ s: tip(sA), path: pf, t: t + i * .37, wheel: sA / LC.RD + sl * 30 * t, smoke: .3 * smoke, fire: 1, lamp: ng, headlight: i === 0 ? hl : 0 });
        frames['e' + i] = O.frame('engine'); frames['t' + i] = O.frame('tender');
        for (const a of vh.ax.pilot) a.rotation.z = -sA / .38; for (const a of vh.ax.tender) a.rotation.z = -sA / .42;
        tgt = O.tender.localToWorld(V(LC.REAR, 0, 0)); sc = sA - (LC.PILC - LC.REAR);
        const E = frames['e' + i], wk = clamp(work) * (1 + .6 * sl);
        smokes[i].set({ pos: O.anchors.stack.toArray(), dir: E.Y.clone().multiplyScalar(2.2 + 2.0 * wk).addScaledVector(E.X, -v).toArray(), dens: .95 * smoke * (.3 + .7 * Math.min(1, wk)) });
        vh.railSand.visible = per(sd, i) > .01;
        continue; }
      const r = chain(pf, vh.group, vh.d, tgt, sc); frames[vh.name] = r.f; tgt = r.rear; sc = r.sRear;
      for (const a of vh.ax) a.rotation.z = -s / RT;
    }
    group.updateMatrixWorld(true);
    // brakes, sparks (the showers nearest to the camera), sand jets, caboose lights
    brk.set({ brake, glow, frost });
    const cp = cam || ctx.camera.position, em = [];
    if (sk > .005) for (const q of brk.points('shoe', { cam: cp, max: 32 })) em.push({ ...q, k: sk });
    if (engines.some((_, i) => per(slip, i) > .005)) for (const q of brk.points('rail', { cam: cp, max: 64 })) { const k = clamp(per(slip, engines.findIndex(O => O.engine === q.g))); if (k > .005) em.push({ ...q, k, w: q.w * 1.5 }); }
    em.sort((a, b) => b.w * b.k - a.w * a.k); spk.set({ emitters: em.slice(0, 32), speed: 6, spread: .5, size: sparkSize });
    const streams = []; engines.forEach((O, i) => { const k = clamp(per(sd, i)); if (k < .005) return; const nz = O.loco.anchors.nozzles;
      nz.forEach((n, j) => { const s1 = j < 2 ? 1 : -1, xd = j % 2 === 0 ? .15 : -2.30; streams.push({ a: O.engine.localToWorld(n.clone()), b: O.engine.localToWorld(V(xd + .14, .01, s1 * .7525)), k }); }); });
    snd.set({ streams });
    K.win.emissiveIntensity = 1.7 * ng; K.red.emissiveIntensity = .4 + 6 * lp;
    for (const tl of tails) tl.g.set(tl.car.group.localToWorld(tl.p.clone()), 1.2 * lp * (.3 + .7 * ng), V(-1, 0, 0).transformDirection(tl.car.group.matrixWorld));
  }
  function show(on) { vis = !!on; group.visible = vis; brk.show(vis);
    for (const O of engines) O.show(vis);
    for (const p of smokes) p.mesh.visible = vis; if (!vis) { spk.mesh.visible = false; snd.mesh.visible = false; for (const tl of tails) tl.g.mesh.visible = false; } }
  const vk = k => typeof k === 'number' ? vehicles[k] : vehicles.find(v => v.name === k);
  const anchors = {
    front: () => frames.e0.O.clone().addScaledVector(frames.e0.X, LC.FRONT), tail: () => { const v = vehicles[vehicles.length - 1]; return v.group.localToWorld(V(v.d.xR, 0, 0)); },
    stack: (i = 0) => engines[i].anchors.stack, cabWindow: (i = 0, side = 'S') => engines[i].win(side), cabFloor: (i = 0) => engines[i].anchors.cabFloor,
    frame: k => { const v = vk(k); return v ? frames[v.name] : null; }, car: i => frames['c' + i],
    wheel: (k, i = 0) => { const v = vk(k); const xs = v.kind === 'engine' ? [3.1 + .95, 3.1 - .95, .15, -2.30] : v.kind === 'tender' ? [-4.43, -5.87, -7.43, -8.87] : [v.d.xa + AXB, v.d.xa - AXB, v.d.xb + AXB, v.d.xb - AXB]; return v.group.localToWorld(V(xs[i] ?? 0, 0, 0)); },
    shoe: (k, i = 0, side = 1) => { const v = vk(k), rg = brk.rigs.find(r => r.group === v.group); if (!rg) return null; const p = rg.R.halo[i * 2 + (side > 0 ? 0 : 1)]; return p ? v.group.localToWorld(p.clone().setZ(p.z - Math.sign(p.z) * .07)) : null; } };
  return { group, set, show, length, anchors, vehicles, engines, cars, brakes: brk, fx: { sparks: spk, sand: snd, smoke: smokes },
    dims: { length, engines: { front: ef, rear: er }, cars: kinds.slice(), engineLen: LC.FRONT - LC.REAR } };
}

// demo: a short train for the sheet (along +X at z = 0) and a heavy train in a yard (along +X at z = −40, lead pilot tip at x = −10); snow under the night views
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), TR = await import('./train.js');
  const up = V(0, 1, 0), pathA = s => ({ p: V(s, L.RAIL_TOP, 0), dir: V(1, 0, 0), up }), pathY = s => ({ p: V(-200 + s, L.RAIL_TOP, -40), dir: V(1, 0, 0), up });
  const F = await build(ctx, { engines: { front: 1, rear: 1 }, cars: ['box', 'ore', 'logs', 'boiler', 'tank', 'caboose'], seed: 1 });
  const HV = await build(ctx, { engines: { front: 2, rear: 0 }, cars: HEAVY, seed: 2 });
  const pathD = s => ({ p: V(60 - s, L.RAIL_TOP, 40), dir: V(-1, 0, 0), up });   // the heavy train heading −X (moon on the camera side) for the brake close-up
  const sF = 45, sH = 190, place = (T, st = {}, cam = null, t = 0, path = null, s = null) => T.set({ s: s ?? (T === F ? sF : sH), path: path || (T === F ? pathA : pathY), t, cam, ...st });
  place(HV, {}, null, 0, pathD, 0); const ED = HV.anchors.frame('e0'); place(F); place(HV);
  TR.track(ctx, { x0: sF - F.length - 8, x1: sF + 10, ballast: true }); TR.track(ctx, { x0: -200, x1: 2, z: -40, ballast: true }); TR.track(ctx, { x0: 54, x1: 240, z: 40, ballast: true });
  const snow = new THREE.Mesh(new THREE.CircleGeometry(420, 72).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#e9eff9', roughness: .86, metalness: 0 }));
  snow.position.set(-40, .004, -20); snow.receiveShadow = true; snow.visible = false; ctx.scene.add(snow);
  const at = (Fr, x, y = 0, z = 0) => Fr.O.clone().addScaledVector(Fr.X, x).addScaledVector(Fr.Y, y).addScaledVector(Fr.Z, z).toArray();
  const tl = F.anchors.tail(), C0 = HV.anchors.car(0), R = F.anchors.frame('e1');
  const NIGHT = { state: 'moon', snow: 1 }, YARD = { brake: .3, smoke: .6, work: .3 };
  const views = [
    { pos: at(ED, 4.2, .75, -2.5), look: at(ED, -6, 1.5, -.2), fov: 56, ...NIGHT, tr: HV, path: pathD, s: 0, st: { brake: 1, glow: .85, sparks: 1, v: 6, work: .15, smoke: .5 }, shadow: { cx: ED.O.x + 6, cz: 40, half: 16, dist: 180 } },
    { pos: [12, 8.5, -29], look: [-32, 2.2, -40], fov: 48, ...NIGHT, tr: HV, st: YARD, shadow: { cx: -40, cz: -40, half: 70, dist: 230 } },
    { pos: [-58, 6.5, -21], look: [-67, 1.9, -40], fov: 56, ...NIGHT, tr: HV, st: YARD, shadow: { cx: -67, cz: -40, half: 34, dist: 200 } },
    { pos: [tl.x - 7, tl.y + 5.5, tl.z + 14], look: [tl.x + 18, tl.y + 4, tl.z], fov: 52, ...NIGHT, tr: F, st: { work: 1, smoke: 1.25, v: 1.2 } },
    { pos: at(F.anchors.frame('e0'), 2.2, .55, 2.6), look: at(F.anchors.frame('e0'), -.4, .2, .76), fov: 46, state: 'hill', tr: F, st: { sand: [1, 0], work: 1, smoke: .6, v: .6 } },
    { pos: at(C0, 3.2, 1.2, 4.2), look: at(C0, 2.75, .45, .4), fov: 46, state: 'day', snow: 1, tr: HV, st: { brake: .25, frost: 1, smoke: .5, work: .2 } },
    { pos: at(R, 3.0, 1.5, 6.0), look: at(R, -1.0, 1.0, 0), fov: 46, ...NIGHT, tr: F, st: { slip: [0, 1], work: 1, smoke: 1.2, v: .3 } } ];
  const S = await showcase(ctx, F.group, { front: 'x', groundY: 0, box: (() => { const b = new THREE.Box3(); for (const v of F.vehicles) b.expandByObject(v.group); return b; })(), views,
    onView: (i, v) => { snow.visible = !!v.snow; const T = v.tr || F; (T === F ? HV : F).show(false); T.show(true); } });
  return { ...S, update(t) { S.update(t); const v = S.views[Math.max(0, Math.min(S.views.length - 1, Math.floor(t + 1e-6)))], T = v.tr || F;
    place(T, v.st || { smoke: .45, work: .4 }, new THREE.Vector3(...v.pos), t, v.path, v.s); } };
}
