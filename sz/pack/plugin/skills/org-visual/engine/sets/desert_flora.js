// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_flora.js: PLANTS, GRASS and AIR of the desert cave place. Desert plants (agave, yucca, prickly pear, ocotillo, barrel cactus, creosote, dead branches) as instanced
// low-poly meshes (sets/desert_flora_kit.js), golden dry grass (instanced blades, wind in the vertex shader from ctx.U.time), dust and insects in the backlight, low haze bands before the distance.
// BACKLIGHT: blades glow and leaf edges shine when the sun is behind them (ctx.U.sunDir + view direction; colour and strength from ctx.sun, so it follows blended states too).
// Placement follows the cave layout (sets/desert_cave_layout.js: path, shack, rock stacks, tunnel), in local set coordinates; the group is moved to o.origin (translation only).
// build(ctx, o) -> { group, grass, air, haze, update(t), spots: { tall, hero, ledge }, stats }. Options: o.origin = [x, y, z] (default [0, 0, 0], same as the cave set),
//   o.cave = result of sets/desert_cave.js build (its boulders [{ x, z, r }] (local) thicken the grass around them and plants avoid them), o.avoid = more circles { x, z, r } (local),
//   o.heightAt(x, z) = ground height (local; default the cave terrain).
//   spots (LOCAL) tall = [{ x, y, z, h, r, kind }] tall plants near the action (cameras should avoid them), hero = all hand-placed plants, ledge = plants on rock ledges.
// Light: any desert_cave_* state (or a sky_desert_* state); the plants read the sun of the current state. Example: const fl = await build(ctx, { cave }); fl.update(t) per frame.
import * as THREE from 'three';
import * as KIT from './desert_flora_kit.js';
import * as LY from './desert_cave_layout.js';

const C = h => new THREE.Color(h);
const RE_SIG = 'const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in PhysicalMaterial material, inout ReflectedLight reflectedLight';
const IS_SUN = 'step(.999, dot(directLight.direction, normalize((viewMatrix * vec4(uSun, 0.)).xyz)))';

// blade: an arc from the root (aA = root xyz + azimuth, aB = length, width, start tilt, curvature, aC = random, hue, value, 1 = no shadow), the width always faces the camera
const BLADE_VS = /* glsl */`
attribute vec4 aA, aB, aC; uniform float uTime; uniform vec3 uSun, uOff;
vec2 gWind(vec2 p, float t){ float g = sin(dot(p, vec2(.31, .17)) + t * .9) * .5 + sin(dot(p, vec2(-.13, .41)) * 1.7 + t * 1.7) * .3 + .2; float fl = sin(t * 4.1 + p.x * 3.1 + p.y * 2.3); return vec2(.85, .5) * (.05 + .06 * g) + vec2(-.5, .85) * fl * .012; }
vec3 gBladeVertex(float wide, out vec3 nrm, out float gs){
  float s = position.y, side = position.x, len = aB.x; gs = s;
  vec2 dh = vec2(cos(aA.w), sin(aA.w)); float k = max(aB.w, .04), a = aB.z + k * s;
  vec2 arc = vec2(cos(aB.z) - cos(a), sin(a) - sin(aB.z)) / k;
  vec3 p = aA.xyz + len * vec3(dh.x * arc.x, arc.y, dh.y * arc.x), tang = vec3(dh.x * sin(a), cos(a), dh.y * sin(a));
  vec2 wv = gWind(aA.xz, uTime + aC.x * 1.7) * (.6 + .8 * aC.x), wd = wv * len * s * s * 2.2;
  p.xz += wd; p.y -= dot(wd, wd) / max(len * s, .05) * .5; tang = normalize(tang + vec3(wv.x, 0., wv.y) * 2. * s);
  vec3 vd = normalize(cameraPosition - (p + uOff)), sv = cross(tang, vd); sv /= max(length(sv), 1e-4);
  float hw = aB.y * .5 * mix(.7, 1., smoothstep(0., .15, s)) * (1. - pow(s, 1.5));
  vec3 nf = vec3(-cos(a) * dh.x, sin(a), -cos(a) * dh.y); nf *= (dot(nf, uSun) < 0. ? -1. : 1.);
  nrm = normalize(vec3(0., .6, 0.) + nf * .35 + sv * side * .2);
  return p + sv * (side * hw * wide);
}`;

export async function build(ctx, opts = {}) {
  const { scene, U, util } = ctx, L = LY, PAL = L.PAL, R = util.rng(3607), group = new THREE.Group(); group.name = 'desertFlora'; const org = opts.origin || [0, 0, 0]; group.position.set(org[0], org[1], org[2]);
  const gy = opts.heightAt || L.groundH, CV = L.CAVE, SH = L.SHACK, cam0 = L.P.caveCam, door = L.P.shackDoor;
  const avoid = [...(opts.avoid || []), ...((opts.cave && (opts.cave.boulders || (opts.cave.spots && opts.cave.spots.boulders))) || []).filter(b => b && isFinite(b.x) && isFinite(b.z)).map(b => ({ x: b.x, z: b.z, r: b.r || .6 }))];
  const sunC = { value: new THREE.Color() }, refresh = () => { sunC.value.copy(ctx.sun.color).multiplyScalar(ctx.sun.intensity); };

  // ── site rules ──
  const rockTop = (x, z) => L.STACKS.some(M => Math.abs(x - M.cx) < M.ax * 1.3 + 2.5 && Math.abs(z - M.cz) < M.az * 1.3 + 2.5) ? L.rockTop(x, z) : null;   // quick test of the stack hulls before the exact one
  const segDist = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); return Math.hypot(x - ax - dx * t, z - az - dz * t); };
  const pathNear = z => { let bi = 0, bd = 1e9; for (let i = 0; i < L.PATH.length; i++) { const d = Math.abs(L.PATH[i].y - z); if (d < bd) { bd = d; bi = i; } } const a = L.PATH[Math.max(bi - 1, 0)], b = L.PATH[Math.min(bi + 1, L.PATH.length - 1)], t = b.clone().sub(a).normalize(); return { x: L.PATH[bi].x, z: L.PATH[bi].y, ex: -t.y, ez: t.x }; };   // (ex, ez) = perpendicular toward the east
  const pd = pathNear(door.z), inTunnel = (x, z) => z < CV.zFront + .6 && Math.abs(x - CV.xc) < CV.w / 2 + .8, apron = (x, z) => z < CV.zFront + 6 && Math.abs(x - CV.xc) < CV.w / 2 + .6;
  const sight = (x, z) => segDist(x, z, cam0.x, cam0.z, 0, 0), doorWay = (x, z) => segDist(x, z, door.x, door.z, pd.x, pd.z);
  const onRock = (x, z, m) => rockTop(x, z) !== null || rockTop(x + m, z) !== null || rockTop(x - m, z) !== null || rockTop(x, z + m) !== null || rockTop(x, z - m) !== null;
  const placed = [];   // { x, z, r }
  const okPlant = (x, z, r, h) => L.pathDist(x, z) >= 1.7 + Math.min(r, .9) * .55 && Math.hypot(x, z) >= 1.4 + r * .5 && Math.hypot(x - SH.x, z - SH.z) >= 3 + r * .3 && !inTunnel(x, z) && !apron(x, z)
    && (h < .5 || sight(x, z) >= 2.2) && doorWay(x, z) >= 1.2 + r * .4 && !onRock(x, z, r * .6 + .4) && avoid.every(a => Math.hypot(x - a.x, z - a.z) >= a.r + r * .5 + .2) && placed.every(p => Math.hypot(x - p.x, z - p.z) >= (p.r + r) * .75 + .15);
  const okGrass = (x, z, h) => L.pathDist(x, z) >= 1.75 && Math.hypot(x, z) >= 1.4 && Math.hypot(x - SH.x, z - SH.z) >= 2.5 && !inTunnel(x, z) && (!apron(x, z) || (h <= .32 && L.pathDist(x, z) >= 2))
    && (h < .55 || z > -3 || sight(x, z) >= 2) && doorWay(x, z) >= .9 && !onRock(x, z, .3) && avoid.every(a => Math.hypot(x - a.x, z - a.z) >= a.r * .9);

  // ── kinds: geometry (variants), radius and height at scale 1, material ──
  const plantMat = (tr, rim) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84, metalness: 0, side: THREE.DoubleSide }); m.customProgramCacheKey = () => 'desert_plant';
    m.onBeforeCompile = sh => { sh.uniforms.uSunC = sunC; sh.uniforms.uSun = U.sunDir; sh.uniforms.uTr = { value: tr }; sh.uniforms.uRim = { value: rim };
      sh.fragmentShader = 'uniform vec3 uSunC, uSun; uniform float uTr, uRim;\n' + sh.fragmentShader.replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Direct_Plant( ${RE_SIG} ) {
          RE_Direct_Physical( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
          float back = clamp(dot(-geometryViewDir, directLight.direction), 0., 1.), rim = pow(1. - clamp(dot(geometryNormal, geometryViewDir), 0., 1.), 2.4);
          vec3 lr = mix(directLight.color, uSunC, ${IS_SUN} * .75);                               // the edge shines on the side away from the sun as well (the leaf's own shadow does not switch it off)
          reflectedLight.directDiffuse += lr * RECIPROCAL_PI * (material.diffuseColor * vec3(1.25, 1.1, .7) + vec3(.02)) * (uTr * .6 * back * back + uRim * rim * (.15 + .85 * back));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Plant`); };
    return m; };
  const K = {
    agave:    { geo: [0, 1, 2].map(i => KIT.agave(util.rng(11 + i * 7), PAL)), r: .62, h: .66, mat: plantMat(.2, 1.6) },
    yuccaA:   { geo: [KIT.yucca(util.rng(21), PAL, { trunk: .55, stalk: 1.8 }), KIT.yucca(util.rng(22), PAL, { trunk: .38, stalk: 1.5, leaves: 64 })], r: .55, h: 2.6, mat: plantMat(.5, .8) },
    yuccaB:   { geo: [KIT.yucca(util.rng(23), PAL, { trunk: .3, stalk: 0 }), KIT.yucca(util.rng(24), PAL, { trunk: 0, stalk: 1.1, leaves: 56 })], r: .55, h: 1.1, mat: null },
    pear:     { geo: [0, 1, 2].map(i => KIT.pear(util.rng(31 + i * 5), PAL, { depth: i === 1 ? 3 : 2 })), r: .5, h: .85, mat: plantMat(.35, .9) },
    ocotillo: { geo: [KIT.ocotillo(util.rng(41), PAL), KIT.ocotillo(util.rng(43), PAL)], r: 1, h: 3.4, mat: plantMat(.1, .7) },
    barrel:   { geo: [KIT.barrel(util.rng(51), PAL)], r: .23, h: .48, mat: plantMat(.15, 1.1) },
    creosote: { geo: [0, 1, 2].map(i => KIT.creosote(util.rng(61 + i * 3), PAL)), r: .75, h: 1, mat: plantMat(.6, .6) },
    branch:   { geo: [KIT.deadBranch(util.rng(71)), KIT.deadBranch(util.rng(73))], r: .8, h: .35, mat: null },
  };
  K.yuccaB.mat = K.yuccaA.mat; K.branch.mat = K.ocotillo.mat;
  const inst = {}, spots = { tall: [], hero: [], ledge: [] }, tufts = [];
  const put = (kind, x, z, s, y = null, tag = '') => { const k = K[kind], v = Math.floor(R() * k.geo.length), key = kind + v, yy = y === null ? gy(x, z) - .02 * s : y; (inst[key] = inst[key] || { kind, v, list: [] }).list.push({ x, y: yy, z, s, rot: R() * 6.2832, tx: (R() - .5) * .1, tz: (R() - .5) * .1, tint: [.88 + .24 * R(), .9 + .2 * R(), .88 + .24 * R()] });
    placed.push({ x, z, r: k.r * s }); const sp = { x, y: yy, z, h: k.h * s, r: k.r * s, kind }; if (tag === 'hero') { spots.hero.push(sp); if (sp.h >= 1.2) spots.tall.push(sp); } if (tag === 'ledge') spots.ledge.push(sp); return sp; };

  // ── hero plants near the action: [kind, z, offset from the path axis (+ east, - west), scale] ──
  const HERO = [['agave', -2.2, 2.6, 1.3], ['agave', -3.5, -2.6, 1.05], ['yuccaA', 1.6, 2.95, 1.1], ['pear', 3.9, 2.55, 1.15], ['pear', .6, -2.75, 1.05], ['yuccaB', 3.6, -2.5, .9], ['agave', 5.3, 2.4, .8],
    ['barrel', -.9, 2.1, 1.05], ['barrel', 2.4, -2.15, .85], ['ocotillo', 4.8, 5.2, 1.05], ['ocotillo', -5.6, -5.8, .95], ['ocotillo', -7.2, 6.4, 1.1], ['agave', -6.4, 3.1, 1.2], ['agave', -7.6, -3.3, 1],
    ['yuccaA', -4.7, -4.6, 1], ['yuccaA', 8.4, 3.5, .95], ['creosote', -1.5, 4.7, 1.1], ['creosote', 2.2, -5.4, 1.2], ['pear', -9.6, 3.4, 1], ['agave', 9.6, -3.2, 1.05], ['pear', 5.6, -7.9, 1], ['barrel', -4.4, 2.2, .8],
    ['agave', 1.2, 4.4, .7], ['creosote', 7.2, 5.6, 1.05], ['yuccaB', -2.6, 5.4, .85], ['agave', 11.6, 2.7, 1.1], ['pear', 12.8, -2.9, 1.1], ['branch', -2.9, 3.6, 1], ['branch', 6.5, -3.4, 1.1]];
  for (const [kind, z0, off, s] of HERO) { const p = pathNear(z0); let x = p.x + p.ex * off, z = p.z + p.ez * off, ok = false;
    for (let i = 0; i < 8 && !ok; i++) { ok = okPlant(x, z, K[kind].r * s, K[kind].h * s); if (!ok) { x += p.ex * Math.sign(off) * .35; z += p.ez * Math.sign(off) * .35; } }
    if (ok) put(kind, x, z, s, null, 'hero'); }
  // ── scatter up to 35 m (denser near the action) and a sparse band up to 70 m ──
  const pick = (r, z) => { const q = R(); return q < .30 ? 'creosote' : q < .48 ? 'agave' : q < .62 ? 'pear' : q < .72 ? (z > 6 ? 'yuccaA' : 'yuccaB') : q < .80 ? 'yuccaB' : q < .88 ? 'barrel' : q < .93 ? 'ocotillo' : 'branch'; };
  for (let i = 0; i < 1500; i++) { const r = 3 + 32 * Math.pow(R(), .8), a = R() * 6.2832, x = Math.sin(a) * r, z = Math.cos(a) * r, kind = pick(r, z), s = (kind === 'agave' ? .6 : .7) + .55 * R();
    if (R() > (r < 14 ? .32 : .2)) continue; if (okPlant(x, z, K[kind].r * s, K[kind].h * s)) put(kind, x, z, s); }
  for (let i = 0; i < 260; i++) { const r = 35 + 38 * R(), a = R() * 6.2832, x = Math.sin(a) * r, z = Math.cos(a) * r, kind = R() < .6 ? 'creosote' : R() < .5 ? 'yuccaA' : 'ocotillo', s = .9 + .6 * R(); if (R() < .4 && okPlant(x, z, K[kind].r * s, 0)) put(kind, x, z, s); }
  // ── rock ledges: a flat spot near an edge seen from the action ──
  const ledgeAt = (x, z) => { const top = rockTop(x, z); if (top === null || top < .7) return null; for (const [dx, dz] of [[.45, 0], [-.45, 0], [0, .45], [0, -.45]]) { const t = rockTop(x + dx, z + dz); if (t === null || Math.abs(t - top) > .03) return null; }
    const d = Math.hypot(x, z) || 1, f1 = rockTop(x - x / d * 1.1, z - z / d * 1.1), f2 = rockTop(x, z + 1.1); return (f1 === null || f1 < top - .3 || f2 === null || f2 < top - .3) ? top : null; };
  const ledgeTufts = []; let nl = 0;
  for (let i = 0; i < 9000 && (nl < 64 || ledgeTufts.length < 130); i++) { const M = L.STACKS[i % L.STACKS.length], x = M.cx + (R() - .5) * 2 * (M.ax + 1), z = M.cz + (R() - .5) * 2 * (M.az + 1), top = ledgeAt(x, z); if (top === null) continue;
    if (R() < .45 && nl < 64) { const q = R(), kind = q < .42 ? 'agave' : q < .6 ? 'creosote' : q < .76 ? 'yuccaB' : q < .86 ? 'yuccaA' : q < .95 ? 'pear' : 'barrel', s = (kind === 'agave' ? .5 : .55) + .4 * R();
      if (placed.every(p => Math.hypot(x - p.x, z - p.z) >= (p.r + K[kind].r * s) * .8 + .3)) { put(kind, x, z, s, top - .02, 'ledge'); nl++; } }
    else if (ledgeTufts.length < 130) ledgeTufts.push([x, z, top]); }
  // instances
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), col = new THREE.Color(); let nPlants = 0;
  for (const { kind, v, list } of Object.values(inst)) { const m = new THREE.InstancedMesh(K[kind].geo[v], K[kind].mat, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = kind + v;
    list.forEach((o, i) => { E.set(o.tx, o.rot, o.tz, 'YXZ'); Q4.setFromEuler(E); M4.compose(P3.set(o.x, o.y, o.z), Q4, S3.set(o.s, o.s * (.94 + .12 * ((i * 7) % 5) / 4), o.s)); m.setMatrixAt(i, M4); m.setColorAt(i, col.setRGB(...o.tint)); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; group.add(m); nPlants += list.length; }

  // ── GRASS: tufts of blades ──
  const A = [], B = [], Cc = [];
  const tuft = (x, z, y, o) => { for (let i = 0; i < o.n; i++) { const a = R() * 6.2832, q = Math.sqrt(R()), rr = o.spread * q, len = o.h * (.5 + .5 * R()) * (1 - .3 * q);
    A.push(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, a + (R() - .5) * 1.4); B.push(len, o.wid * (.7 + .6 * R()), o.lean * (.12 + .88 * q) + R() * .08, .25 + R() * (o.droop || .9)); Cc.push(R(), o.hue + (R() - .5) * .22, o.val * (.85 + .3 * R()), o.ns || 0); } };
  const TY = { bunch: () => ({ n: 46, h: .42 + .22 * R(), spread: .09 + .05 * R(), lean: .75, wid: .017 }), tall: () => ({ n: 72, h: .95 + .4 * R(), spread: .13, lean: .5, wid: .021, droop: 1.15 }),
    short: () => ({ n: 16, h: .15 + .1 * R(), spread: .07, lean: .9, wid: .014 }), sprig: () => ({ n: 4, h: .07 + .09 * R(), spread: .03, lean: .8, wid: .012, ns: 1 }) };
  const grow = (type, x, z, y = null, k = 1, w = 1) => { const o = TY[type](); if (y === null && !okGrass(x, z, o.h)) return false; o.n = Math.max(3, Math.round(o.n * k)); o.wid *= w; o.hue = R(); o.val = .9 + .2 * R(); if (w > 1.3) o.ns = 1;
    tuft(x, z, y === null ? gy(x, z) - .01 : y, o); if (type === 'tall') tufts.push({ x, y: gy(x, z), z, h: o.h, r: .35, kind: 'grass' }); return true; };
  for (let z = 16; z > -13.6; z -= .26) for (const sd of [-1, 1]) { const p = pathNear(z + (R() - .5) * .2), at = d => [p.x + p.ex * sd * d, p.z + p.ez * sd * d];   // along the fence: a dense band
    grow(R() < .72 ? 'bunch' : 'short', ...at(1.78 + R() * .5)); if (R() < .55) grow(R() < .6 ? 'bunch' : 'short', ...at(2.25 + R() * .9)); if (R() < .3) grow('bunch', ...at(3.1 + R() * 1.6)); }
  for (let i = 0; i < 20; i++) { const sd = i % 2 ? 1 : -1, p = pathNear(-9.5 + i * .85 + (R() - .5) * .5); grow('tall', p.x + p.ex * sd * (1.85 + R() * .45), p.z + p.ez * sd * (1.85 + R() * .45)); }   // tall tufts by the path
  for (let i = 0; i < 90; i++) { const a = R() * 6.2832, r = 2.5 + R() * R() * 1.1; grow(R() < .7 ? 'bunch' : 'short', SH.x + Math.cos(a) * r, SH.z + Math.sin(a) * r); }   // around the shack
  for (const b of avoid) for (let i = 0, n = Math.round(6 + b.r * 9); i < n; i++) { const a = R() * 6.2832, r = b.r * (.92 + R() * .4); grow(R() < .65 ? 'bunch' : 'short', b.x + Math.cos(a) * r, b.z + Math.sin(a) * r); }   // around the boulders
  for (const h of spots.hero) for (let i = 0; i < 6; i++) { const a = R() * 6.2832, r = h.r * (.55 + R() * .6); grow('short', h.x + Math.cos(a) * r, h.z + Math.sin(a) * r); }
  for (let i = 0; i < 2600; i++) { const r = 2 + 33 * Math.pow(R(), .75), a = R() * 6.2832, x = Math.sin(a) * r, z = Math.cos(a) * r; if (util.fbm(x * .16 + 9, z * .16 + 4) < .47) continue;   // sparse islands elsewhere
    const q = R(); grow(q < .55 ? 'bunch' : q < .96 ? 'short' : 'tall', x, z, null, r > 20 ? .6 : 1, r > 20 ? 1.5 : 1); }
  for (let i = 0; i < 5200; i++) { const r = 1.5 + 12 * Math.sqrt(R()), a = R() * 6.2832; grow('sprig', Math.sin(a) * r, Math.cos(a) * r); }   // tiny shoots near the action (detail density)
  for (let i = 0; i < 1400; i++) { const r = 35 + 40 * R(), a = R() * 6.2832, x = Math.sin(a) * r, z = Math.cos(a) * r; if (util.fbm(x * .1 + 2, z * .1 + 7) > .45) grow('bunch', x, z, null, .25, 2.4); }   // distance: a few thicker blades per tuft
  for (const [x, z, top] of ledgeTufts) grow(R() < .6 ? 'bunch' : 'short', x, z, top - .01, .8);
  const nBlades = A.length / 4, seg = 5, bp = [], bi = [];
  for (let i = 0; i < seg; i++) { const s = Math.pow(i / seg, .85); bp.push(-1, s, 0, 1, s, 0); } bp.push(0, 1, 0);
  for (let i = 0; i < seg - 1; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bi.push((seg - 1) * 2, (seg - 1) * 2 + 1, seg * 2);
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gg.setIndex(bi); gg.instanceCount = nBlades;
  gg.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); gg.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); gg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 4));
  const desat = (c, k) => { const l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k); };
  const gu = { uTime: U.time, uSun: U.sunDir, uSunC: sunC, uOff: { value: group.position }, cBase: { value: C(PAL.grassBase) }, cMid: { value: desat(C(PAL.grassMid), .24) }, cTip: { value: desat(C(PAL.grassTip), .12) } };
  const gmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }); gmat.customProgramCacheKey = () => 'desert_blade';
  gmat.onBeforeCompile = sh => { Object.assign(sh.uniforms, gu);
    sh.vertexShader = 'varying float vS; varying vec3 vTint;\n' + BLADE_VS + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal; float gS; vec3 gP = gBladeVertex(1., objectNormal, gS);').replace('#include <begin_vertex>', 'vec3 transformed = gP; vS = gS; vTint = aC.yzw;');
    sh.fragmentShader = 'uniform vec3 uSunC, uSun, cBase, cMid, cTip; varying float vS; varying vec3 vTint; float gAo; vec3 gTr;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 gC = mix(cBase, cMid, smoothstep(0., .34, vS)); gC = mix(gC, cTip, smoothstep(.42, 1., vS));
        gC = mix(gC, gC * vec3(.72, .98, .68), clamp(vTint.x * 1.7 - .75, 0., 1.) * .6);                            // some tufts greener
        gC = mix(gC, vec3(dot(gC, vec3(.3, .6, .1))) * vec3(1.08, 1., .84), clamp(.4 - vTint.x * 1.7, 0., 1.) * .8);   // some bleached to straw
        gC *= vTint.y; gAo = mix(.4, 1., smoothstep(0., .65, vS)); gTr = gC * vec3(1.22, 1.08, .6) * (.3 + .7 * vS); diffuseColor.rgb = gC;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Direct_Blade( ${RE_SIG} ) {
          vec3 Ld = directLight.direction; float dif = clamp((dot(geometryNormal, Ld) + .5) / 1.5, 0., 1.), back = clamp(dot(-geometryViewDir, Ld), 0., 1.); back = back * back * (.4 + .6 * back);
          float isSun = ${IS_SUN}, sh = clamp(directLight.color.g / max(uSunC.g, 1e-4), 0., 1.);
          vec3 lg = mix(directLight.color, uSunC * smoothstep(.02, .4, sh), isSun), ld = mix(directLight.color, uSunC * smoothstep(0., .7, sh), isSun * .6);   // a sparse own shadow of the tuft does not kill the glow, a full shadow (shack, rock) does
          reflectedLight.directDiffuse += RECIPROCAL_PI * (ld * dif * material.diffuseColor + lg * gTr * (.10 + 1.05 * back));
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Blade`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= gAo; reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectSpecular = vec3(0.);'); };
  const gdepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); gdepth.customProgramCacheKey = () => 'desert_blade_depth';
  gdepth.onBeforeCompile = sh => { Object.assign(sh.uniforms, gu); sh.vertexShader = BLADE_VS + '\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 gN; float gS; vec3 transformed = gBladeVertex(1.5, gN, gS); if (aC.x > .5 || aC.w > .5) transformed = vec3(0., -9999., 0.);'); };   // half of the blades (the wider ones) cast shadows
  const grass = new THREE.Mesh(gg, gmat); grass.customDepthMaterial = gdepth; grass.castShadow = grass.receiveShadow = true; grass.frustumCulled = false; grass.name = 'grass'; grass.onBeforeRender = refresh; group.add(grass);

  // ── AIR: dust and insects (additive dots; they glow in the backlight and near the lantern) ──
  const aP = [], aK = [], lan = L.P.lantern, mote = (x, y, z, size, kind, speed, bright) => { aP.push(x, y, z, R()); aK.push(size, kind, speed, bright); };
  for (let i = 0; i < 320; i++) { const x = (R() - .5) * 17, z = -12 + R() * 21; mote(x, gy(x, z) + .15 + 2.9 * Math.pow(R(), 1.8), z, .007 + .011 * R(), 0, .6 + .8 * R(), .35 + .65 * R()); }
  for (let i = 0; i < 130; i++) mote(CV.xc + (R() - .5) * 10, .3 + 5.2 * R(), -15.5 + R() * 6, .008 + .012 * R(), 0, .6 + .8 * R(), .35 + .65 * R());   // in front of the cave mouth
  for (let i = 0; i < 46; i++) { const x = (R() - .5) * 14, z = -10 + R() * 18; if (L.pathDist(x, z) < 1.3) continue; mote(x, gy(x, z) + .35 + 1.2 * R(), z, .011 + .008 * R(), 1, 1, .8 + .5 * R()); }
  for (let i = 0; i < 7; i++) mote(lan.x, lan.y - .05, lan.z, .012, 2, 1, 1);
  const ag = new THREE.InstancedBufferGeometry(); ag.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); ag.setIndex([0, 1, 2, 0, 2, 3]); ag.instanceCount = aP.length / 4;
  ag.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(aP), 4)); ag.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(aK), 4));
  const au = { uOff: { value: group.position }, uTime: U.time, uSun: U.sunDir, uSunC: sunC, uLamps: U.lamps, uLamp: { value: C(PAL.lanternGlow) }, uLampPos: { value: lan.clone() }, uFog: { value: ctx.post.P.fogCol } };
  const amat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: au, depthWrite: false,
    vertexShader: /* glsl */`attribute vec4 aP, aK; uniform float uTime, uLamps; uniform vec3 uSun, uSunC, uLamp, uLampPos, uFog, uOff; varying vec2 vQ; varying vec3 vC;
      void main(){ float t = uTime, sd = aP.w, fade; vec3 p = aP.xyz + uOff;
        if (aK.y < .5) { float ph = fract(t * .02 * aK.z + sd); p += vec3(.9, .12, .45) * (ph - .5) * 5. + vec3(sin(t * .31 * aK.z + sd * 40.), sin(t * .23 + sd * 71.) * .35, cos(t * .27 * aK.z + sd * 23.)) * .35; fade = sin(ph * 3.14159); }
        else if (aK.y < 1.5) { float w = 1.4 + 2.2 * fract(sd * 7.1); p += vec3(sin(t * w + sd * 50.) * .45 + sin(t * w * 2.3 + sd * 11.) * .12, sin(t * w * 1.7 + sd * 31.) * .18, cos(t * w * 1.2 + sd * 17.) * .45 + sin(t * w * 2.9 + sd * 5.) * .1); fade = .65 + .35 * sin(t * 23. + sd * 90.); }
        else { float w = 2.2 + 2. * fract(sd * 3.3), r = .14 + .3 * fract(sd * 9.7); p += vec3(cos(t * w + sd * 60.) * r, sin(t * w * 1.6 + sd * 20.) * .12, sin(t * w + sd * 60.) * r); fade = uLamps * (.7 + .3 * sin(t * 29. + sd * 77.)); }
        vec3 V = p - cameraPosition; float dist = length(V); V /= dist; float dl = length(p - uLampPos - uOff), rad = max(aK.x, dist * .0011), en = aK.x / rad;
        vec3 c = uSunC * (.012 + .30 * pow(max(dot(V, uSun), 0.), 4.)) + uLamp * uLamps * .9 / (1. + dl * dl * 1.6) + uFog * .04;
        vC = c * aK.w * fade * en * en * smoothstep(.5, 1.4, dist) * (1. - smoothstep(28., 45., dist)); vQ = position.xy;
        vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * rad; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying vec2 vQ; varying vec3 vC; void main(){ float a = smoothstep(1., 0., length(vQ)); gl_FragColor = vec4(vC * a * a, 1.); }' }));
  amat.blendSrc = THREE.OneFactor; amat.blendDst = THREE.OneFactor;
  const air = new THREE.Mesh(ag, amat); air.frustumCulled = false; air.renderOrder = 6; air.name = 'air'; group.add(air);

  // ── low haze bands between the action and the distance: the bottom edge follows the terrain, they fade at the top and the bottom (no edge on the ground) ──
  const hp = [], hu = [], hi = [], HS = [[0, 46, 44, 6], [-.9, 58, 50, 7], [.95, 62, 52, 7.5], [.35, 84, 70, 9], [-.45, 96, 80, 10], [-1.75, 70, 55, 8], [1.8, 76, 60, 8], [.05, 128, 110, 12]];   // azimuth from the south, distance, half width, height
  HS.forEach(([az, rd, hw, hh], k) => { const cx = Math.sin(az) * rd, cz = Math.cos(az) * rd, tx = Math.cos(az), tz = -Math.sin(az), n = 24, i0 = hp.length / 3;
    for (let j = 0; j <= n; j++) { const u = j / n, x = cx + tx * (u * 2 - 1) * hw, z = cz + tz * (u * 2 - 1) * hw, y = gy(x, z) - .4; hp.push(x, y, z, x, y + hh, z); hu.push(u, 0, k, u, 1, k); if (j) { const a = i0 + (j - 1) * 2; hi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } });
  const hgeo = new THREE.BufferGeometry(); hgeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hgeo.setAttribute('aU', new THREE.Float32BufferAttribute(hu, 3)); hgeo.setIndex(hi);
  const hmat = ctx.keepAlpha(new THREE.ShaderMaterial({ uniforms: { uTime: U.time, uSun: U.sunDir, uSunC: sunC, uFog: { value: ctx.post.P.fogCol }, uAmt: { value: .16 } }, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 aU; varying vec3 vU, vW; void main(){ vU = aU; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`uniform float uTime, uAmt; uniform vec3 uSun, uSunC, uFog; varying vec3 vU, vW;
      float h1(float p){ return fract(sin(p * 127.1) * 43758.5453); } float n1(float p){ float i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(h1(i), h1(i + 1.), f); }
      void main(){ vec3 V = normalize(vW - cameraPosition); float v = clamp(vU.y, 0., 1.), a = pow(max(sin(3.14159 * clamp(vU.x, 0., 1.)), 0.), .7) * pow(v, .6) * pow(1. - v, 1.6) * 3.3 * uAmt * (.6 + .4 * n1(vU.x * 5. + uTime * .012 + vU.z * 7.));
        vec3 c = uFog * 1.15 + uSunC * (.006 + .05 * pow(max(dot(V, uSun), 0.), 6.)); gl_FragColor = vec4(c, a); }` }));
  const haze = new THREE.Mesh(hgeo, hmat); haze.frustumCulled = false; haze.renderOrder = 4; haze.name = 'lowHaze'; group.add(haze);

  spots.tall.push(...tufts); refresh(); ctx.onState.push(refresh); scene.add(group);
  const stats = { plants: nPlants, blades: nBlades, hero: spots.hero.length, ledge: spots.ledge.length, motes: aP.length / 4 };
  return { group, grass, air, haze, spots, stats, update(t) { refresh(); } };
}

