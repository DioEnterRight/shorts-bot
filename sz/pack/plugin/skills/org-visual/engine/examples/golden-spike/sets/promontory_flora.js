// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/promontory_flora.js: COPY of desert_range_flora.js for the golden-spike episode: AVOID(x, z, r) keeps the stage and the track clear, SKIP drops desert-only kinds (yucca, prickly pear, barrel cactus).
// Original header: sets/desert_range_flora.js: plants and small detail of the desert range (helper of sets/desert_range.js): creosote bushes, yuccas, prickly pears, dead branches, stones and pebbles,
// dry golden grass (instanced blades with wind and backlight; the method of sets/desert_flora.js). Local range coordinates.
import * as THREE from 'three';
import * as L from './desert_cave_layout.js';
import * as KIT from './desert_flora_kit.js';
import { fbm, lerp, clamp, hash2 } from '../core/util.js';
import { blob, Geo as RGeo } from './desert_cave_kit.js';
import { C, mul, mix3, roadDist, yardK, lineDist, ROAD } from './desert_range_kit.js';

const PAL = L.PAL;
// building footprints [x0, z0, x1, z1]: nothing grows in them
export const RECTS = [[-3.6, -2.9, 3.6, 2.6], [-1.1, 25.9, 1.1, 28.1], [-30.5, -42.5, -16.5, -33], [5.8, -74, 24.2, -43.6], [-10.5, -76, -3.5, -67.5], [29.4, -47.6, 46.6, -39], [33.4, -58.6, 50.6, -50], [-35.6, -62.6, -30.4, -57.4],
  [23.2, -40, 30.8, -34], [-8.2, -28.6, 1.8, -26], [7.3, -24.2, 11.7, -17.8], [-16.6, -53.6, -13.4, -50.4]];
const inRect = (x, z, m = 0) => RECTS.some(r => x > r[0] - m && x < r[2] + m && z > r[1] - m && z < r[3] + m);

const IS_SUN = 'step(.999, dot(directLight.direction, normalize((viewMatrix * vec4(uSun, 0.)).xyz)))';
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

export let AVOID = null, SKIP = [];
export const setFlora = (avoid, skip = []) => { AVOID = avoid; SKIP = skip; };
export function buildFlora(ctx, group, mats, hAt, tracks, R) {
  const U = ctx.U, okPlant = (x, z, r) => !(AVOID && AVOID(x, z, r)) && !inRect(x, z, r * .6 + .3) && roadDist(x, z) > 2.5 + r * .5 && yardK(x, z) < .35 && tracks.every(t => lineDist(t, x, z) > 1.2 + r * .4);
  const okGrass = (x, z) => !(AVOID && AVOID(x, z, 0)) && !inRect(x, z, .1) && roadDist(x, z) > 1.95 && yardK(x, z) < .8 && tracks.every(t => lineDist(t, x, z) > .98);
  const stats = {}, placed = [];
  // ── shrubs and plants (instances) ──
  const far = (() => { const G = new KIT.Geo(), cL = new THREE.Color(PAL.creosote), V = (x, y, z) => new THREE.Vector3(x, y, z); for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283 + R(), r = i ? .3 + .2 * R() : 0; G.blob(V(Math.cos(a) * r, .28 + .22 * R() + (i ? 0 : .2), Math.sin(a) * r), .3 + .16 * R(), .26 + .14 * R(), cL.clone().multiplyScalar(.62 + .5 * R())); } return G.build(); })();
  const K = { creosote: { geo: [0, 1, 2].map(i => KIT.creosote(ctx.util.rng(61 + i * 3), PAL)), r: .75 }, far: { geo: [far], r: .7 }, yucca: { geo: [KIT.yucca(ctx.util.rng(21), PAL, { trunk: .55, stalk: 1.8 }), KIT.yucca(ctx.util.rng(23), PAL, { trunk: .3, stalk: 0 })], r: .55 },
    pear: { geo: [0, 1].map(i => KIT.pear(ctx.util.rng(31 + i * 5), PAL, { depth: 2 })), r: .5 }, barrel: { geo: [KIT.barrel(ctx.util.rng(51), PAL)], r: .23 }, branch: { geo: [KIT.deadBranch(ctx.util.rng(71)), KIT.deadBranch(ctx.util.rng(73))], r: .8 } };
  const inst = {}, put = (kind, x, z, s, force = false) => { if (SKIP.includes(kind)) return; const k = K[kind]; if (!force && (!okPlant(x, z, k.r * s) || placed.some(p => Math.hypot(x - p[0], z - p[1]) < (p[2] + k.r * s) * .8))) return false;
    const v = Math.floor(R() * k.geo.length), key = kind + v; (inst[key] = inst[key] || { kind, v, list: [] }).list.push({ x, y: hAt(x, z) - .02 * s, z, s, rot: R() * 6.2832, tx: (R() - .5) * .1, tz: (R() - .5) * .1, tint: [.86 + .26 * R(), .9 + .2 * R(), .86 + .26 * R()] }); if (kind !== 'far') placed.push([x, z, k.r * s]); return true; };
  for (const [kind, x, z, s] of [['yucca', -11.5, 8.5, 1.1], ['yucca', 7.5, 14, .95], ['yucca', -17, -9, 1], ['yucca', 15, 5, 1.05], ['yucca', 22, 36, 1.1], ['yucca', -24, 19, 1], ['yucca', -38, -22, 1.1], ['yucca', 47, -20, 1], ['yucca', 3.8, 33, .9],
    ['creosote', 5.2, 5.6, 1.2], ['creosote', -4.4, 9.5, 1.1], ['creosote', 4.6, 21, 1.25], ['creosote', -3.6, 31.5, 1.1], ['creosote', -19, 10.5, 1.3], ['creosote', -27.5, 14, 1.15], ['creosote', -15.5, -32.5, 1.1], ['creosote', -29.5, -31.5, 1.2], ['creosote', 4.5, -40, 1.1], ['creosote', 27, -43, 1.2],
    ['pear', 4.4, 3.6, 1], ['pear', -3.9, 22.6, 1.05], ['pear', -22, 6, 1.1], ['pear', -21.4, -31.2, .9], ['pear', 13.5, -14, 1], ['barrel', 2.6, 6.9, 1], ['barrel', -1.9, 24.4, .9], ['barrel', -20.3, -33.4, .9], ['barrel', -13, 12, 1],
    ['branch', -2.6, 5.2, 1], ['branch', 6.2, 24, 1.1], ['branch', -25, -32.6, 1], ['branch', -12, -14, 1.1], ['branch', 19.5, -15, 1]]) put(kind, x, z, s);
  for (let i = 0; i < 2400; i++) { const r = 6 + 124 * Math.pow(R(), .72), a = R() * 6.2832, x = Math.sin(a) * r, z = -18 + Math.cos(a) * r; if (fbm(x * .045 + 3, z * .045 + 9) < .44 || R() > .62) continue; const q = R(); put(q < .86 ? 'creosote' : q < .92 ? 'branch' : q < .96 ? 'pear' : 'yucca', x, z, .75 + .7 * R()); }
  for (let i = 0; i < 3400; i++) { const r = 118 + 800 * Math.sqrt(R()), a = R() * 6.2832, x = Math.sin(a) * r, z = -18 + Math.cos(a) * r; if (fbm(x * .02 + 3, z * .02 + 9) < .36 || lineDist(ROAD, x, z) < 5) continue; put('far', x, z, 1 + 1.2 * R() + r * .0022, true); }
  const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), col = new THREE.Color();
  for (const { kind, v, list } of Object.values(inst)) { const m = new THREE.InstancedMesh(K[kind].geo[v], mats.plant, list.length); m.castShadow = kind !== 'far'; m.receiveShadow = true; m.frustumCulled = false; m.name = 'r_' + kind + v;
    list.forEach((o, i) => { E.set(o.tx, o.rot, o.tz, 'YXZ'); Q4.setFromEuler(E); M4.compose(P3.set(o.x, o.y, o.z), Q4, S3.set(o.s, o.s * (.9 + .2 * ((i * 7) % 5) / 4), o.s)); m.setMatrixAt(i, M4); m.setColorAt(i, col.setRGB(...o.tint)); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; group.add(m); stats[kind] = (stats[kind] || 0) + list.length; }

  // ── stones and pebbles (instances of three shapes; rock material with relief) ──
  const sc = mix3(C(PAL.pebble), C(PAL.sandDark), .45), stones = [0, 1, 2].map(i => { const G = new RGeo(); blob(G, { c: [0, .18, 0], r: [1, .58 + .14 * i, .78], seed: 11 + i * 7, detail: 2, lump: .32, chips: 4, cut: .34, col: (x, y, z, ny, hr) => mul(sc, (.62 + .5 * hr) * (.9 + .2 * hash2(x * 9, z * 9))) }); return G.build(); });
  const sl = [[], [], []], rock = (x, z, s) => { if (inRect(x, z, s * .8)) return; sl[Math.floor(R() * 3)].push([x, hAt(x, z) - s * .1, z, s, R() * 6.2832, .82 + .36 * R()]); };
  const ring = (cx, cz, r0, r1, n, s0, s1) => { for (let i = 0; i < n; i++) { const r = lerp(r0, r1, Math.sqrt(R())), a = R() * 6.2832; rock(cx + Math.sin(a) * r, cz + Math.cos(a) * r, lerp(s0, s1, R() * R())); } };
  ring(0, 0, 2.5, 13, 900, .018, .075); ring(0, 0, 3, 16, 46, .09, .3); ring(0, 27, .9, 7, 260, .018, .07); ring(0, 27, 1.5, 9, 18, .09, .26); ring(-23.5, -33.5, .5, 6.5, 800, .016, .07); ring(-23.5, -33.5, 1, 8, 22, .08, .24);
  ring(15, -40, 2, 11, 320, .018, .07); ring(-24, 15, 1, 12, 420, .02, .08); ring(-24, 15, 2, 14, 30, .1, .34); ring(9.5, -19, 1, 7, 240, .018, .07); ring(-5, -8, 2, 14, 300, .018, .07);
  for (let i = 0; i < 900; i++) { const r = 8 + 150 * Math.pow(R(), .8), a = R() * 6.2832, x = Math.sin(a) * r, z = -18 + Math.cos(a) * r; if (roadDist(x, z) > 1.6) rock(x, z, .07 + .32 * R() * R()); }
  sl.forEach((list, k) => { const m = new THREE.InstancedMesh(stones[k], mats.rock, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.name = 'r_stone' + k;
    list.forEach((o, i) => { E.set(0, o[4], 0); Q4.setFromEuler(E); M4.compose(P3.set(o[0], o[1], o[2]), Q4, S3.set(o[3], o[3] * (.8 + .4 * ((i * 5) % 7) / 6), o[3] * (.85 + .3 * ((i * 3) % 5) / 4))); m.setMatrixAt(i, M4); m.setColorAt(i, col.setScalar(o[5])); });
    m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; group.add(m); stats.stones = (stats.stones || 0) + list.length; });

  // ── grass ──
  const A = [], B = [], Cc = [];
  const tuft = (x, z, y, o) => { for (let i = 0; i < o.n; i++) { const a = R() * 6.2832, q = Math.sqrt(R()), rr = o.spread * q, len = o.h * (.5 + .5 * R()) * (1 - .3 * q);
    A.push(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, a + (R() - .5) * 1.4); B.push(len, o.wid * (.7 + .6 * R()), o.lean * (.12 + .88 * q) + R() * .08, .25 + R() * (o.droop || .9)); Cc.push(R(), o.hue + (R() - .5) * .22, o.val * (.85 + .3 * R()), o.ns || 0); } };
  const TY = { bunch: () => ({ n: 44, h: .4 + .22 * R(), spread: .09 + .05 * R(), lean: .75, wid: .017 }), tall: () => ({ n: 68, h: .9 + .4 * R(), spread: .13, lean: .5, wid: .021, droop: 1.15 }),
    short: () => ({ n: 16, h: .15 + .1 * R(), spread: .07, lean: .9, wid: .014 }), sprig: () => ({ n: 4, h: .07 + .09 * R(), spread: .03, lean: .8, wid: .012, ns: 1 }) };
  let nT = 0; const grow = (type, x, z, k = 1, w = 1, force = false) => { if (!force && !okGrass(x, z)) return false; const o = TY[type](); o.n = Math.max(3, Math.round(o.n * k)); o.wid *= w; o.hue = R(); o.val = .9 + .2 * R(); if (w > 1.3) o.ns = 1; tuft(x, z, hAt(x, z) - .01, o); nT++; return true; };
  const disc = (cx, cz, r0, r1, n, mixT) => { for (let i = 0; i < n; i++) { const r = lerp(r0, r1, Math.sqrt(R())), a = R() * 6.2832, q = R(); grow(q < mixT[0] ? 'bunch' : q < mixT[0] + mixT[1] ? 'short' : 'tall', cx + Math.sin(a) * r, cz + Math.cos(a) * r); } };
  disc(0, 0, 3.4, 12, 260, [.5, .43]); disc(0, 4.5, .3, 3.2, 46, [.6, .3]); disc(0, 27, 1.3, 7, 90, [.5, .4]); disc(-23.5, -33, .6, 7, 150, [.45, .47]); disc(15, -41, 5, 12, 90, [.45, .5]); disc(-24, 16, .5, 13, 210, [.5, .36]); disc(9.5, -19.5, 2.6, 7, 70, [.5, .45]); disc(-5, -10, 2.5, 12, 110, [.5, .45]);
  for (const r of RECTS.slice(2)) for (let i = 0; i < 26; i++) { const e = Math.floor(R() * 4), t = R(), d = .12 + R() * .9, x = e < 2 ? lerp(r[0], r[2], t) : (e === 2 ? r[0] - d : r[2] + d), z = e < 2 ? (e ? r[3] + d : r[1] - d) : lerp(r[1], r[3], t); grow(R() < .35 ? 'bunch' : 'short', x, z); }   // at the feet of the buildings
  for (let i = 4; i < ROAD.length - 1; i += 2) { const p = ROAD[i], rr = Math.hypot(p[0], p[1]); if (rr > 125) break; const a = ROAD[i - 1], b = ROAD[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), px = -(b[1] - a[1]) / l, pz = (b[0] - a[0]) / l;
    if (R() < .5) grow('short', p[0] + px * (R() - .5) * .5, p[1] + pz * (R() - .5) * .5, .7, 1, true); for (const s of [-1, 1]) if (R() < .75) { const d = s * (2.05 + R() * .9); grow(R() < .55 ? 'bunch' : 'short', p[0] + px * d, p[1] + pz * d); } }
  for (let i = 0; i < 3000; i++) { const r = 5 + 115 * Math.pow(R(), .78), a = R() * 6.2832, x = Math.sin(a) * r, z = -18 + Math.cos(a) * r; if (fbm(x * .13 + 9, z * .13 + 4) < .47) continue; const q = R(); grow(q < .5 ? 'bunch' : q < .95 ? 'short' : 'tall', x, z, r > 60 ? .6 : 1, r > 60 ? 1.5 : 1); }
  for (const [cx, cz, rr, n] of [[0, 1, 11, 2800], [0, 27, 6, 900], [-23.5, -33.5, 6.5, 1400], [15, -40.5, 9, 500], [-24, 16, 11, 900], [9.5, -19.5, 6, 400]]) for (let i = 0; i < n; i++) { const r = rr * Math.sqrt(R()), a = R() * 6.2832; grow('sprig', cx + Math.sin(a) * r, cz + Math.cos(a) * r); }
  for (let i = 0; i < 1500; i++) { const r = 110 + 170 * R(), a = R() * 6.2832, x = Math.sin(a) * r, z = -18 + Math.cos(a) * r; if (fbm(x * .1 + 2, z * .1 + 7) > .45 && lineDist(ROAD, x, z) > 3) grow('bunch', x, z, .25, 2.4, true); }
  const nBlades = A.length / 4, seg = 5, bp = [], bi = [];
  for (let i = 0; i < seg; i++) { const s = Math.pow(i / seg, .85); bp.push(-1, s, 0, 1, s, 0); } bp.push(0, 1, 0);
  for (let i = 0; i < seg - 1; i++) { const a = i * 2; bi.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } bi.push((seg - 1) * 2, (seg - 1) * 2 + 1, seg * 2);
  const gg = new THREE.InstancedBufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); gg.setIndex(bi); gg.instanceCount = nBlades;
  gg.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); gg.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); gg.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 4));
  const desat = (c, k) => { const l = c.r * .2126 + c.g * .7152 + c.b * .0722; return c.lerp(new THREE.Color(l, l, l), k); }, TC = h => new THREE.Color(h);
  const gu = { uTime: U.time, uSun: U.sunDir, uSunC: mats.sunC, uOff: { value: group.position }, cBase: { value: TC(PAL.grassBase) }, cMid: { value: desat(TC(PAL.grassMid), .24) }, cTip: { value: desat(TC(PAL.grassTip), .12) } };
  const gmat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, side: THREE.DoubleSide }); gmat.customProgramCacheKey = () => 'desert_range_blade';
  gmat.onBeforeCompile = sh => { Object.assign(sh.uniforms, gu);
    sh.vertexShader = 'varying float vS; varying vec3 vTint;\n' + BLADE_VS + '\n' + sh.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal; float gS; vec3 gP = gBladeVertex(1., objectNormal, gS);').replace('#include <begin_vertex>', 'vec3 transformed = gP; vS = gS; vTint = aC.yzw;');
    sh.fragmentShader = 'uniform vec3 uSunC, uSun, cBase, cMid, cTip; varying float vS; varying vec3 vTint; float gAo; vec3 gTr;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 gC = mix(cBase, cMid, smoothstep(0., .34, vS)); gC = mix(gC, cTip, smoothstep(.42, 1., vS));
        gC = mix(gC, gC * vec3(.72, .98, .68), clamp(vTint.x * 1.7 - .95, 0., 1.) * .5);
        gC = mix(gC, vec3(dot(gC, vec3(.3, .6, .1))) * vec3(1.08, 1., .84), clamp(.55 - vTint.x * 1.7, 0., 1.) * .8);
        gC *= vTint.y; gAo = mix(.4, 1., smoothstep(0., .65, vS)); gTr = gC * vec3(1.22, 1.08, .6) * (.3 + .7 * vS); diffuseColor.rgb = gC;`)
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
      .replace('#include <lights_physical_pars_fragment>', /* glsl */`#include <lights_physical_pars_fragment>
        void RE_Direct_RBlade( ${mats.RE_SIG} ) {
          vec3 Ld = directLight.direction; float dif = clamp((dot(geometryNormal, Ld) + .5) / 1.5, 0., 1.), back = clamp(dot(-geometryViewDir, Ld), 0., 1.); back = back * back * (.4 + .6 * back);
          float isSun = ${IS_SUN}, sh = clamp(directLight.color.g / max(uSunC.g, 1e-4), 0., 1.);
          vec3 lg = mix(directLight.color, uSunC * smoothstep(.02, .4, sh), isSun), ld = mix(directLight.color, uSunC * smoothstep(0., .7, sh), isSun * .6);
          reflectedLight.directDiffuse += RECIPROCAL_PI * (ld * dif * material.diffuseColor + lg * gTr * (.10 + 1.05 * back) * isSun);
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_RBlade`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse *= gAo; reflectedLight.directSpecular = vec3(0.); reflectedLight.indirectSpecular = vec3(0.);'); };
  const gdepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); gdepth.customProgramCacheKey = () => 'desert_range_blade_depth';
  gdepth.onBeforeCompile = sh => { Object.assign(sh.uniforms, gu); sh.vertexShader = BLADE_VS + '\n' + sh.vertexShader.replace('#include <begin_vertex>', 'vec3 gN; float gS; vec3 transformed = gBladeVertex(1.5, gN, gS); if (aC.x > .5 || aC.w > .5) transformed = vec3(0., -9999., 0.);'); };
  const grass = new THREE.Mesh(gg, gmat); grass.customDepthMaterial = gdepth; grass.castShadow = grass.receiveShadow = true; grass.frustumCulled = false; grass.name = 'rangeGrass'; grass.onBeforeRender = mats.refresh; group.add(grass);
  stats.tufts = nT; stats.blades = nBlades;
  return { stats, grass };
}
