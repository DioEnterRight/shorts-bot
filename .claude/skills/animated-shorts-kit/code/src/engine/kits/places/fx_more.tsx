// ENGINE kits/places/fx_more: the reel VFX of 14_REEL_LOOK §6 that are SHAPES, not GPU points: soft lit puffs (explosion
// fireball + smoke billows, the black smoke column), debris, shock and sound rings, speed lines, the x-ray / hologram ghost
// of a library model and the self-drawing dashed map route. Every value is a pure function of the frame f and a seed (no
// Math.random, no state between frames), so any frame renders alone (Remotion renders out of order; farm chunks join).
// Everything sits under a NoInk root (CARD_ROOTS): no world ink, left out of the Blender world export like the particles.
// Meshes, not points / GL lines: no point-size cap, no pop at the frame edge, same size at 540 and 1080.
import React, {useCallback, useLayoutEffect, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useFrame, useLoader, useThree} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {CARD_ROOTS} from '../../chars/card/CardChar';
import {modelUrl, PACK_SCALE} from '../models/Model';
import {R} from './prims';

type V3 = [number, number, number];
const TAU = Math.PI * 2;
const sat = (x: number) => Math.min(1, Math.max(0, x));
const sstep = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** seeded random stream (prims R wants a positive integer seed) */
const rng = (seed: number, salt: number) => R(Math.abs(Math.round(seed * 977 + salt * 131)) % 2000000000 + 1);

/** a ref callback that keeps the object out of the ink pass from its first frame (registered at commit, like the cards) */
function useNoInkRef<T extends THREE.Object3D>() {
  const cur = useRef<T | null>(null);
  return useCallback((o: T | null) => { if (cur.current) CARD_ROOTS.delete(cur.current); cur.current = o; if (o) CARD_ROOTS.add(o); }, []);
}
/** fx objects live on their own layer: the main camera sees every layer (Video Rig), but the contact-shadow camera (layer 0)
 *  does not, so a quad / ribbon / puff never drops a square contact shadow (that pass ignores the shaders' discards) */
export const FX_LAYER = 2;
const NoInkG: React.FC<{children: React.ReactNode; visible?: boolean}> = ({children, visible = true}) => {
  const ink = useNoInkRef<THREE.Group>(), g = useRef<THREE.Group | null>(null);
  const ref = useCallback((o: THREE.Group | null) => { ink(o); g.current = o; }, [ink]);
  useLayoutEffect(() => { g.current?.traverse((o) => o.layers.set(FX_LAYER)); });   // after every commit: children mounted later too
  return <group ref={ref} visible={visible}>{children}</group>;
};

// =====================================================================================================================
// PUFFS: soft camera-facing billows with fake-sphere light (a toy cloud ball) and an optional fire heat (white-hot core
// -> yellow -> orange -> dark red -> smoke). Sorted far-to-near every frame (in useFrame, before the post chain draws).
// =====================================================================================================================
const PUFF_VERT = /* glsl */ `
attribute vec3 iPos; attribute vec4 iCol; attribute vec3 iMisc;   // iMisc = size (m), heat 0..1, seed
uniform vec3 uLight;
varying vec2 vUv; varying vec4 vCol; varying vec2 vHS; varying vec3 vL;
void main() {
  vec4 mv = modelViewMatrix * vec4(iPos, 1.0);
  mv.xy += position.xy * iMisc.x;
  vUv = position.xy * 2.0; vCol = iCol; vHS = iMisc.yz;
  vL = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);
  gl_Position = projectionMatrix * mv;
}`;
const PUFF_FRAG = /* glsl */ `
uniform float uAmb; uniform float uDif; uniform float uSoft;
varying vec2 vUv; varying vec4 vCol; varying vec2 vHS; varying vec3 vL;
vec3 ramp(float h) {   // fire colour by heat, HDR so the bloom picks the hot core up
  vec3 a = vec3(0.55, 0.05, 0.01) * 1.1, b = vec3(1.0, 0.26, 0.02) * 1.7, c = vec3(1.0, 0.62, 0.08) * 2.5, d = vec3(1.0, 0.92, 0.62) * 3.6;
  return h < 0.4 ? mix(a, b, h / 0.4) : h < 0.75 ? mix(b, c, (h - 0.4) / 0.35) : mix(c, d, clamp((h - 0.75) / 0.3, 0.0, 1.0));
}
void main() {
  float r = length(vUv), ang = atan(vUv.y, vUv.x), s = vHS.y * 37.0;
  float edge = 0.86 + 0.07 * sin(ang * 5.0 + s) + 0.035 * sin(ang * 9.0 - s * 1.7);   // billowy rim
  float a = 1.0 - smoothstep(edge - uSoft, edge, r);
#ifdef DEPTH_ONLY
  if (a * vCol.a < 0.55) discard;   // the dense core writes depth: depth of field and AO see the smoke where it is
  gl_FragColor = vec4(0.0); return;
#endif
  if (a * vCol.a < 0.004) discard;
  float rr = clamp(r / edge, 0.0, 1.0);
  vec3 n = vec3(vUv / edge, sqrt(max(0.0, 1.0 - rr * rr)));                            // the ball's normal (view space)
  vec3 lit = vCol.rgb * (uAmb + uDif * max(dot(n, vL), 0.0)) * (0.82 + 0.18 * n.z);
  float hot = vHS.x * (0.55 + 0.9 * (1.0 - rr));                                       // the core stays hot longest
  vec3 col = mix(lit, ramp(clamp(hot, 0.0, 1.1)) * (0.72 + 0.28 * n.z), smoothstep(0.02, 0.42, hot));   // fire balls keep a soft rim too
  gl_FragColor = vec4(col, a * vCol.a);
}`;
const QUAD = new THREE.PlaneGeometry(1, 1);
const W = 10;   // floats per puff in the source buffer: x y z  r g b a  size heat seed
class PuffSys {
  k = 0; src: Float32Array; ord: number[] = []; dz: Float32Array;
  geo = new THREE.InstancedBufferGeometry(); pos: THREE.InstancedBufferAttribute; col: THREE.InstancedBufferAttribute; misc: THREE.InstancedBufferAttribute;
  mesh: THREE.Mesh; depth: THREE.Mesh; mat: THREE.ShaderMaterial;
  constructor(public cap: number, light: V3, amb: number, dif: number, soft: number, order: number) {
    this.src = new Float32Array(cap * W); this.dz = new Float32Array(cap);
    this.geo.index = QUAD.index; this.geo.setAttribute('position', QUAD.getAttribute('position'));
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); this.col = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);
    this.misc = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    for (const a of [this.pos, this.col, this.misc]) a.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('iPos', this.pos); this.geo.setAttribute('iCol', this.col); this.geo.setAttribute('iMisc', this.misc); this.geo.instanceCount = 0;
    this.mat = new THREE.ShaderMaterial({vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, transparent: true, depthWrite: false,
      uniforms: {uLight: {value: new THREE.Vector3(...light).normalize()}, uAmb: {value: amb}, uDif: {value: dif}, uSoft: {value: soft}}});
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order;
    // after the colour: a depth-only copy (no colour) so the post chain's depth sees the puff cores (else they blur as sky)
    const dm = new THREE.ShaderMaterial({vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, defines: {DEPTH_ONLY: ''}, colorWrite: false, depthWrite: true,
      transparent: true, uniforms: this.mat.uniforms});
    this.depth = new THREE.Mesh(this.geo, dm); this.depth.frustumCulled = false; this.depth.renderOrder = order + 0.5; this.mesh.add(this.depth);
  }
  begin() { this.k = 0; }
  add(x: number, y: number, z: number, size: number, c: THREE.Color, a: number, heat = 0, seed = 0) {
    if (this.k >= this.cap || a <= 0.004 || size <= 0.001) return;
    this.src.set([x, y, z, c.r, c.g, c.b, Math.min(1, a), size, heat, seed], this.k++ * W);
  }
  /** upload, sorted far-to-near from `eye` (puff space); no eye = in order of adding */
  flush(eye?: THREE.Vector3) {
    const n = this.k, s = this.src; this.ord.length = n;
    for (let i = 0; i < n; i++) { this.ord[i] = i; this.dz[i] = eye ? (s[i * W] - eye.x) ** 2 + (s[i * W + 1] - eye.y) ** 2 + (s[i * W + 2] - eye.z) ** 2 : -i; }
    if (eye) this.ord.sort((a, b) => this.dz[b] - this.dz[a] || a - b);
    const P = this.pos.array as Float32Array, C = this.col.array as Float32Array, M = this.misc.array as Float32Array;
    for (let j = 0; j < n; j++) { const o = this.ord[j] * W;
      P[j * 3] = s[o]; P[j * 3 + 1] = s[o + 1]; P[j * 3 + 2] = s[o + 2];
      C[j * 4] = s[o + 3]; C[j * 4 + 1] = s[o + 4]; C[j * 4 + 2] = s[o + 5]; C[j * 4 + 3] = s[o + 6];
      M[j * 3] = s[o + 7]; M[j * 3 + 1] = s[o + 8]; M[j * 3 + 2] = s[o + 9]; }
    this.geo.instanceCount = n; this.pos.needsUpdate = this.col.needsUpdate = this.misc.needsUpdate = true;
  }
}
const INV = new THREE.Matrix4(), EYE = new THREE.Vector3();
/** a puff system for one component; fill it in the render body (begin / add / flush), it re-sorts itself before drawing */
function usePuffs(cap: number, o: {light?: V3; amb?: number; dif?: number; soft?: number; order?: number} = {}) {
  const sys = useMemo(() => new PuffSys(cap, o.light ?? [0.35, 1, 0.45], o.amb ?? 0.55, o.dif ?? 0.6, o.soft ?? 0.3, o.order ?? 5), [cap]);
  useFrame(({camera}) => {   // priority 0: runs before the post chain (PostFX, priority 1) renders this frame
    const m = sys.mesh; if (!m.parent) return;
    m.updateWorldMatrix(true, false); INV.copy(m.matrixWorld).invert(); EYE.copy(camera.position).applyMatrix4(INV); sys.flush(EYE);
  });
  return sys;
}
const C = (hex: string) => new THREE.Color(hex);
const TMP = new THREE.Color();

// =====================================================================================================================
// RINGS / GLOW: one quad, billboard or flat on the ground; the shape is drawn in the fragment shader (no GL lines).
// =====================================================================================================================
const RING_VERT = /* glsl */ `
uniform float uSize; uniform float uFlat;
varying vec2 vUv;
void main() {
  vUv = position.xy * 2.0;
  vec4 mv;
  if (uFlat > 0.5) mv = modelViewMatrix * vec4(position.x * uSize, 0.0, -position.y * uSize, 1.0);   // lying on the parent's xz plane
  else { mv = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); mv.xy += position.xy * uSize; }      // facing the camera
  gl_Position = projectionMatrix * mv;
}`;
// uMode 0: rings (sound rings: up to 4 alive, born every uEvery s, each lives uLife s; or one shock ring when uEvery = 0)
// uMode 1: glow (soft round light, additive)
const RING_FRAG = /* glsl */ `
uniform float uMode; uniform float uT; uniform float uEvery; uniform float uLife; uniform float uCount; uniform float uW;
uniform float uR0; uniform float uArc; uniform float uDir; uniform vec3 uColor; uniform float uAlpha;
varying vec2 vUv;
void main() {
  float r = length(vUv), a = 0.0;
  if (uMode > 0.5) { a = exp(-r * r * 5.0) * (1.0 - smoothstep(0.8, 1.0, r)); }
  else {
    float ang = atan(vUv.y, vUv.x), d = abs(mod(ang - uDir + 3.14159265, 6.2831853) - 3.14159265);
    float arc = uArc >= 0.999 ? 1.0 : 1.0 - smoothstep(uArc * 3.14159265 - 0.3, uArc * 3.14159265, d);
    for (int k = 0; k < 4; k++) {
      float j = uEvery > 0.0 ? floor(uT / uEvery) - float(k) : float(k), age = uT - j * max(uEvery, 0.0);
      if (j < 0.0 || (uCount > 0.0 && j >= uCount) || (uEvery <= 0.0 && k > 0)) continue;
      float ph = age / uLife; if (ph < 0.0 || ph > 1.0) continue;
      float rad = uR0 + (1.0 - uR0) * (1.0 - (1.0 - ph) * (1.0 - ph)) * 0.92, w = uW * (1.0 - 0.35 * ph);
      float band = 1.0 - smoothstep(w * 0.3, w * 0.5, abs(r - rad));
      a = max(a, band * pow(1.0 - ph, 1.3) * smoothstep(0.0, 0.1, ph));
    }
    a *= arc;
  }
  a *= uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;
type RingU = {uSize: number; uFlat?: number; uMode?: number; uT?: number; uEvery?: number; uLife?: number; uCount?: number; uW?: number;
  uR0?: number; uArc?: number; uDir?: number; uColor?: string; uAlpha?: number};
function ringMat(add: boolean, depthTest: boolean) {
  return new THREE.ShaderMaterial({vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, depthTest,
    blending: add ? THREE.AdditiveBlending : THREE.NormalBlending, side: THREE.DoubleSide,
    uniforms: {uSize: {value: 1}, uFlat: {value: 0}, uMode: {value: 0}, uT: {value: 0}, uEvery: {value: 0}, uLife: {value: 1}, uCount: {value: 0}, uW: {value: 0.1},
      uR0: {value: 0.1}, uArc: {value: 1}, uDir: {value: 0}, uColor: {value: new THREE.Color('#ffffff')}, uAlpha: {value: 1}}});
}
function setRing(m: THREE.ShaderMaterial, u: RingU) {
  for (const [k, v] of Object.entries(u)) { if (k === 'uColor') (m.uniforms.uColor.value as THREE.Color).set(v as string); else m.uniforms[k].value = v; }
}

// =====================================================================================================================
// EXPLOSION: fireball (white-hot core -> orange -> dark smoke billowing up over ~1 s), flying debris with gravity (hot
// chunks trail smoke), a ground dust ring, a flat shock ring, a quick air-shock ring, a light flash (glow + point light).
// =====================================================================================================================
export type ExplosionP = {f: number; origin: V3; start?: number; scale?: number; seed?: number; ground?: number; debris?: number; light?: boolean};
export const EXPLOSION_SECONDS = 4.4;
const NF = 18, ND = 12, NT = 5, TS = 6;   // fireball puffs, dust puffs, debris with smoke trails x trail puffs
const SMOKE0 = C('#2f2a28'), SMOKE1 = C('#77706a'), DUST = C('#a8987f'), TRAIL = C('#4d4642');
const DEBRIS_COLS = ['#3a302a', '#55493d', '#2c2a28', '#6a5a48'];
/** `origin` = the blast point (parent space); `start` = frame of the blast; `scale` 1 = a car-sized blast (~6 m smoke). */
export const Explosion: React.FC<ExplosionP> = ({f, origin, start = 0, scale = 1, seed = 1, ground = 0, debris = 14, light = true}) => {
  const s = scale, t = (f - start) / 30, on = t >= 0 && t <= EXPLOSION_SECONDS, [ox, oy, oz] = origin, low = oy - ground < 2.5 * s;
  const puffs = usePuffs(NF + ND + NT * TS, {soft: 0.32});
  const rnd = useMemo(() => {   // every puff's and chunk's fixed randoms
    const r = rng(seed, 11), fire = Array.from({length: NF}, () => [r(), r(), r(), r(), r(), r(), r(), r()]);
    const dust = Array.from({length: ND}, () => [r(), r(), r()]), chunks = Array.from({length: 24}, () => [r(), r(), r(), r(), r(), r(), r(), r()]);
    return {fire, dust, chunks};
  }, [seed]);
  const deb = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({roughness: 0.85, metalness: 0.05}), 24);
    m.frustumCulled = false; m.castShadow = true;
    for (let i = 0; i < 24; i++) m.setColorAt(i, C(DEBRIS_COLS[i % DEBRIS_COLS.length]));
    return m;
  }, []);
  const mats = useMemo(() => ({shock: ringMat(true, true), air: ringMat(true, true), glow: ringMat(true, false)}), []);   // the flash glow lights everything round the blast
  const lightRef = useRef<THREE.PointLight>(null);

  puffs.begin(); deb.count = 0;
  let lightI = 0;
  if (on) {
    // ---- fireball: puffs fly out fast, cool from the outside in, then billow up as smoke and thin away
    const e = 1 - Math.exp(-t * 7);
    rnd.fire.forEach(([a, b, c, d, g, h, k, m], i) => {
      const th = a * TAU, y = 0.12 + 0.88 * b, xz = Math.sqrt(1 - y * y), D = 0.45 + 0.75 * c, S = 0.8 + 0.55 * d;
      const cool = (0.5 + 0.6 * g) * (1.25 - 0.4 * (D - 0.45) / 0.75), rise = (0.45 + 0.8 * h) * (0.6 + 0.8 * y), end = 2.7 + 1.5 * k;
      const px = ox + Math.cos(th) * xz * D * 1.6 * e * s, pz = oz + Math.sin(th) * xz * D * 1.6 * e * s;
      const py = oy + (0.5 + y * D * 1.4 * e + rise * t + 0.22 * t * t) * s;
      const heat = sat(1 - t / cool) ** 1.1, a0 = sstep(-0.05, 0.03, t) * (1 - sstep(end - 1.1, end, t));
      TMP.copy(SMOKE0).lerp(SMOKE1, sstep(0.5, 3.4, t));
      puffs.add(px, py, pz, S * s * (0.55 + 1.15 * e + 0.3 * t), TMP, a0, heat, m + i * 0.13);
    });
    // ---- ground dust ring: low brown billows rolling outward
    if (low) rnd.dust.forEach(([a, b, c], i) => {
      const th = (i / ND + a * 0.06) * TAU, Rr = (0.5 + 3.4 * (1 - Math.exp(-t * 3.2))) * s * (0.8 + 0.4 * b);
      const a0 = 0.8 * sstep(0, 0.08, t) * (1 - sstep(0.9 + c * 0.5, 2.0 + c * 0.5, t));
      puffs.add(ox + Math.cos(th) * Rr, ground + (0.25 + 0.3 * b + 0.2 * t) * s, oz + Math.sin(th) * Rr,
        (0.45 + 1.0 * (1 - Math.exp(-t * 2.5)) + 0.15 * t) * s * (0.8 + 0.4 * c), DUST, a0, 0, a + i);
    });
    // ---- debris: thrown chunks on gravity arcs, resting where they land; the first NT trail smoke and fire
    const g = 9.8 * s, n = Math.min(24, Math.max(0, Math.round(debris))), Q = new THREE.Quaternion(), M4 = new THREE.Matrix4(), AX = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const [a, b, c, d, h, k, m, q] = rnd.chunks[i], th = a * TAU, hs = (1.4 + 3.6 * b) * s, vy = (4.0 + 5.0 * c) * s, sz = (0.09 + 0.17 * d) * s;
      const y0 = oy + 0.4 * s, gy = ground + sz * 0.35, disc = vy * vy + 2 * g * (y0 - gy), tl = (vy + Math.sqrt(Math.max(0, disc))) / g;
      const at = (tau: number) => { const u = Math.min(tau, tl); return [ox + Math.cos(th) * hs * u, Math.max(gy, y0 + vy * u - 0.5 * g * u * u), oz + Math.sin(th) * hs * u]; };
      const [x, y, z] = at(t), shrink = 1 - sstep(3.6, 4.3, t), u = Math.min(t, tl);
      AX.set(h - 0.5, k - 0.5, m - 0.5).normalize(); Q.setFromAxisAngle(AX, (3 + 9 * q) * u);
      M4.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(sz * shrink, sz * 0.7 * shrink, sz * 1.25 * shrink)); deb.setMatrixAt(deb.count++, M4);
      if (i < NT) for (let j = 1; j <= TS; j++) { const tau = t - j * 0.055; if (tau <= 0 || tau >= tl) continue;
        const [px, py, pz] = at(tau), age = j * 0.055 + Math.max(0, t - tl);
        puffs.add(px, py, pz, (0.16 + 0.07 * j) * s * (1 + age), TRAIL, 0.75 * (1 - j / (TS + 1)) * (1 - sstep(0.4, 1.4, t)), Math.max(0, 0.75 - j * 0.15) * (1 - sstep(0.25, 0.8, t)), i * 3.1 + j); }
    }
    deb.instanceMatrix.needsUpdate = true;
    // ---- rings + flash
    setRing(mats.shock, {uSize: 2 * 1.2 * (0.3 + 6.0 * (1 - Math.exp(-t * 5))) * s, uFlat: 1, uT: t, uEvery: 0, uLife: 0.6, uR0: 0.8, uW: 0.08, uColor: '#fff0d0', uAlpha: low ? 0.55 : 0});
    setRing(mats.air, {uSize: 2 * (0.6 + 4.6 * (1 - Math.exp(-t * 9))) * s, uT: t, uEvery: 0, uLife: 0.36, uR0: 0.85, uW: 0.05, uColor: '#ffffff', uAlpha: 0.75});
    setRing(mats.glow, {uSize: 7.5 * s * (0.55 + 0.45 * sat(t * 6)), uMode: 1, uColor: '#ffc27a', uAlpha: 2.4 * Math.exp(-t * 6.5) * sstep(-0.02, 0.02, t)});
    lightI = light ? 140 * s * s * Math.exp(-t * 5) * sstep(-0.02, 0.02, t) : 0;
  }
  puffs.flush();
  if (lightRef.current) lightRef.current.intensity = lightI;
  return <>
    {/* the flash light stays mounted (intensity 0 outside the blast): the scene's light count never changes */}
    <pointLight ref={lightRef} position={[ox, oy + 1.2 * s, oz]} intensity={lightI} distance={16 * s} decay={1.5} color="#ffa04a" />
    <NoInkG visible={on}>
      <primitive object={deb} />
      <primitive object={puffs.mesh} />
      <mesh geometry={QUAD} material={mats.shock} position={[ox, ground + 0.04, oz]} frustumCulled={false} renderOrder={4} />
      <mesh geometry={QUAD} material={mats.air} position={[ox, oy + 0.9 * s, oz]} frustumCulled={false} renderOrder={6} />
      <mesh geometry={QUAD} material={mats.glow} position={[ox, oy + 0.9 * s, oz]} frustumCulled={false} renderOrder={7} />
    </NoInkG>
  </>;
};

// =====================================================================================================================
// SMOKE COLUMN (Fx kind 'smoke'): a dense dark billowing column of lit puffs, rising and widening, drifting with the wind.
// =====================================================================================================================
export type SmokeP = {f: number; origin: V3; seed?: number; density?: number; height?: number; width?: number; wind?: V3; color?: string; color2?: string; life?: number};
export const SmokeColumn: React.FC<SmokeP> = ({f, origin, seed = 1, density = 1, height = 6, width = 1, wind = [0.5, 0, 0.1], color = '#2b2827', color2 = '#5f5a57', life = 5}) => {
  const n = Math.max(4, Math.round(30 * density)), puffs = usePuffs(n, {soft: 0.26, amb: 0.42, dif: 1.15});   // strong sun side: the billows read, not one flat plume
  const rnd = useMemo(() => { const r = rng(seed, 23); return Array.from({length: n}, () => [r(), r(), r(), r(), r()]); }, [seed, n]);
  const c0 = useMemo(() => C(color), [color]), c1 = useMemo(() => C(color2), [color2]);
  const T = f / 30, [ox, oy, oz] = origin;
  puffs.begin();
  rnd.forEach(([a, b, c, d, e], i) => {
    const ph = (T / (life * (0.9 + 0.2 * d)) + i / n + a * 0.5) % 1, h = ph * height * (0.85 + 0.3 * b);
    const sway = Math.sin(T * 0.9 + e * TAU) * 0.3 * ph * width, sway2 = Math.cos(T * 0.7 + d * TAU) * 0.25 * ph * width;
    TMP.copy(c0).lerp(c1, sstep(0.1, 0.95, ph)).multiplyScalar(0.8 + 0.45 * b);   // a little tone per puff: the billows read
    puffs.add(ox + (c - 0.5) * 0.35 * width + wind[0] * h + sway, oy + h + wind[1] * h, oz + (e - 0.5) * 0.35 * width + wind[2] * h + sway2,
      width * (0.55 + 2.5 * ph) * (0.8 + 0.4 * c), TMP, 0.95 * sstep(0, 0.05, ph) * (1 - sstep(0.55, 1.0, ph)), 0, a * 7 + i);
  });
  puffs.flush();
  return <NoInkG><primitive object={puffs.mesh} /></NoInkG>;
};

// =====================================================================================================================
// SOUND RINGS: white concentric rings from a noise (a ringing bell, a shout, a loud machine), facing the camera.
// =====================================================================================================================
export type RingsP = {f: number; origin: V3; start?: number; every?: number; count?: number; life?: number; scale?: number; color?: string;
  width?: number; arc?: number; dir?: number; opacity?: number; front?: boolean};
/** `scale` = outer radius (m); `every` s between rings; `count` rings then stop (default: endless); `arc` 0..1 of the circle
 *  centred on screen angle `dir` (rad, 0 = right, PI/2 = up); `front` (default) draws over the scene like the reels' 2D marks */
export const SoundRings: React.FC<RingsP> = ({f, origin, start = 0, every = 0.42, count = 0, life, scale = 1.2, color = '#ffffff', width = 0.1, arc = 1, dir = 0, opacity = 0.9, front = true}) => {
  const mat = useMemo(() => ringMat(false, !front), [front]), t = (f - start) / 30;
  setRing(mat, {uSize: 2 * scale, uT: t, uEvery: every, uLife: Math.min(life ?? every * 3, every * 3.9), uCount: count, uR0: 0.14, uW: width, uArc: arc, uDir: dir, uColor: color, uAlpha: t >= 0 ? opacity : 0});
  return <NoInkG><mesh geometry={QUAD} material={mat} position={origin} frustumCulled={false} renderOrder={front ? 990 : 6} /></NoInkG>;
};

// =====================================================================================================================
// SPEED LINES. SpeedStreaks: white streaks running back from a moving object (world space, along `dir`).
// SpeedLines: radial anime lines over the whole frame (screen space) for a dramatic beat.
// =====================================================================================================================
const STREAK_VERT = /* glsl */ `
attribute vec4 iSeed;
uniform float uT; uniform vec3 uO; uniform vec3 uDir; uniform vec3 uSide; uniform vec3 uUp; uniform float uLen; uniform float uRad; uniform float uWid; uniform float uSpeed;
varying vec2 vUv; varying float vA;
void main() {
  float ph = fract(uT * uSpeed * (0.7 + 0.6 * iSeed.w) + iSeed.x), ang = iSeed.y * 6.2831853, rr = uRad * sqrt(0.12 + 0.88 * iSeed.z);
  vec3 c = uO + (uSide * cos(ang) + uUp * sin(ang)) * rr;
  vec3 head = c - uDir * (ph * uLen), tail = head - uDir * (uLen * (0.3 + 0.4 * iSeed.w));
  vec4 h = modelViewMatrix * vec4(head, 1.0), tl = modelViewMatrix * vec4(tail, 1.0);
  vec3 side = cross(tl.xyz - h.xyz, h.xyz); side = length(side) > 1e-6 ? normalize(side) : vec3(0.0, 1.0, 0.0);
  float u = position.x + 0.5;
  vec3 p = mix(h.xyz, tl.xyz, u) + side * position.y * uWid * (1.0 - 0.7 * u);
  vA = sin(ph * 3.14159265); vUv = vec2(u, position.y * 2.0);
  gl_Position = projectionMatrix * vec4(p, 1.0);
}`;
const STREAK_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uAlpha;
varying vec2 vUv; varying float vA;
void main() {
  float a = pow(1.0 - vUv.x, 0.7) * (1.0 - smoothstep(0.35, 1.0, abs(vUv.y))) * vA * uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;
export type StreaksP = {f: number; origin: V3; dir: V3; n?: number; len?: number; radius?: number; width?: number; speed?: number; color?: string; opacity?: number; seed?: number};
/** `origin` = the moving object's centre this frame, `dir` = its direction of travel; streaks fill a tube of `radius` (m),
 *  `len` (m) behind it */
export const SpeedStreaks: React.FC<StreaksP> = ({f, origin, dir, n = 18, len = 3.5, radius = 0.9, width = 0.07, speed = 1.7, color = '#ffffff', opacity = 0.85, seed = 1}) => {
  const geo = useMemo(() => {
    const g = new THREE.InstancedBufferGeometry(), r = rng(seed, 41), s = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) s[i] = r();
    g.index = QUAD.index; g.setAttribute('position', QUAD.getAttribute('position')); g.setAttribute('iSeed', new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    return g;
  }, [n, seed]);
  const mat = useMemo(() => new THREE.ShaderMaterial({vertexShader: STREAK_VERT, fragmentShader: STREAK_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {uT: {value: 0}, uO: {value: new THREE.Vector3()}, uDir: {value: new THREE.Vector3(1, 0, 0)}, uSide: {value: new THREE.Vector3()}, uUp: {value: new THREE.Vector3()},
      uLen: {value: 1}, uRad: {value: 1}, uWid: {value: 0.05}, uSpeed: {value: 1}, uColor: {value: new THREE.Color()}, uAlpha: {value: 1}}}), []);
  const d = new THREE.Vector3(...dir).normalize(), up0 = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(d, up0).normalize(), up = new THREE.Vector3().crossVectors(side, d).normalize(), u = mat.uniforms;
  u.uT.value = f / 30; u.uO.value.set(...origin); u.uDir.value.copy(d); u.uSide.value.copy(side); u.uUp.value.copy(up);
  u.uLen.value = len; u.uRad.value = radius; u.uWid.value = width; u.uSpeed.value = speed; (u.uColor.value as THREE.Color).set(color); u.uAlpha.value = opacity;
  return <NoInkG><mesh geometry={geo} material={mat} frustumCulled={false} renderOrder={6} /></NoInkG>;
};

const SCREEN_VERT = /* glsl */ `
varying vec2 vNdc;
void main() { vNdc = position.xy * 2.0; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }`;
const SPEED_FRAG = /* glsl */ `
uniform float uAspect; uniform vec2 uCenter; uniform float uN; uniform float uInner; uniform float uStr; uniform float uPat; uniform vec3 uColor;
varying vec2 vNdc;
float hash(float x) { return fract(sin(x * 127.1 + 311.7) * 43758.5453); }
void main() {
  vec2 p = vNdc - uCenter; p.x *= uAspect;
  float r = length(p), u = (atan(p.y, p.x) / 6.2831853 + 0.5) * uN, id = floor(u), fu = fract(u);
  float h1 = hash(id + uPat * 17.3), h2 = hash(id * 1.7 + uPat * 3.1), h3 = hash(id * 2.9 + uPat * 7.7);
  float r0 = uInner * (0.8 + 0.75 * h2), w = (0.12 + 0.5 * h1) * smoothstep(r0, r0 + 0.9, r);
  float line = (1.0 - smoothstep(w * 0.5, w * 0.5 + 0.06, abs(fu - 0.5 - (h2 - 0.5) * 0.3))) * step(0.3, h3);
  float a = line * smoothstep(r0, r0 + 0.3, r) * uStr * (0.55 + 0.45 * h1);
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
}`;
export type SpeedLinesP = {f: number; strength?: number; n?: number; center?: [number, number]; inner?: number; color?: string; seed?: number; step?: number};
/** radial lines over the frame: `strength` 0..1 (fade it in / out round the beat), `center` in screen NDC (-1..1),
 *  `inner` = clear radius (fraction of the half-height); a fresh line pattern every `step` frames (the anime flicker) */
export const SpeedLines: React.FC<SpeedLinesP> = ({f, strength = 1, n = 90, center = [0, 0], inner = 0.55, color = '#ffffff', seed = 1, step = 2}) => {
  const mat = useMemo(() => new THREE.ShaderMaterial({vertexShader: SCREEN_VERT, fragmentShader: SPEED_FRAG, transparent: true, depthWrite: false, depthTest: false,
    uniforms: {uAspect: {value: 9 / 16}, uCenter: {value: new THREE.Vector2()}, uN: {value: 120}, uInner: {value: 0.5}, uStr: {value: 1}, uPat: {value: 0}, uColor: {value: new THREE.Color()}}}), []);
  const u = mat.uniforms, {size} = useThree();
  u.uAspect.value = size.width / Math.max(1, size.height); u.uN.value = n; u.uCenter.value.set(...center); u.uInner.value = inner; u.uStr.value = sat(strength); u.uPat.value = Math.floor(f / Math.max(1, step)) + seed * 31; (u.uColor.value as THREE.Color).set(color);
  return <NoInkG visible={strength > 0.003}><mesh geometry={QUAD} material={mat} frustumCulled={false} renderOrder={1000} /></NoInkG>;
};

// =====================================================================================================================
// GHOST: a library model (kits/models, e.g. 'blend/tank_panzer_grey') as a glowing see-through x-ray (additive, both
// faces, crisp edges) or a solid-ish hologram (front surface only, fresnel rim), with scanlines rising over it.
// =====================================================================================================================
const GHOST_VERT = /* glsl */ `
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  vec4 lp = vec4(position, 1.0);
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp;
#endif
  vec4 wp = modelMatrix * lp, mv = viewMatrix * wp;
  vN = normalize(normalMatrix * normal); vV = -mv.xyz; vY = wp.y;
  gl_Position = projectionMatrix * mv;
}`;
const GHOST_FRAG = /* glsl */ `
uniform vec3 uColor; uniform float uT; uniform float uFill; uniform float uRim; uniform float uGlow; uniform float uHolo; uniform float uY0; uniform float uH;
varying vec3 vN; varying vec3 vV; varying float vY;
void main() {
  float fr = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
  float scan = 0.8 + 0.5 * smoothstep(0.88, 1.0, fract(vY * 5.0 - uT * 0.9));                       // thin rising scanlines
  float sweep = exp(-pow((fract((vY - uY0) / uH * 0.5 - uT * 0.22) - 0.5) * 7.0, 2.0));              // a bright band sweeping up
  float k = (uFill + uRim * fr) * scan * (1.0 + 0.8 * sweep) * uGlow;
  gl_FragColor = uHolo > 0.5 ? vec4(uColor * (0.55 + 1.6 * fr) * scan * (1.0 + 0.6 * sweep) * uGlow, clamp(0.38 + 0.55 * fr, 0.0, 1.0)) : vec4(uColor * k, 1.0);
}`;
const EDGES = new Map<string, THREE.EdgesGeometry>();
export type GhostP = {name: string; p: V3; f: number; ry?: number; s?: number; color?: string; mode?: 'xray' | 'holo'; edges?: boolean; over?: boolean; glow?: number};
/** `mode` 'xray' (default: see-through, inner parts show) or 'holo' (front surface only); `over`: draw over everything
 *  (the ghost shows through walls / the real model); `glow` brightness. Draw it INSTEAD of the <Model> for an x-ray beat. */
export const Ghost: React.FC<GhostP> = ({name, p, f, ry = 0, s = 1, color = '#3ee6ff', mode = 'xray', edges = true, over = false, glow = 1}) => {
  const gltf = useLoader(GLTFLoader, modelUrl(name), (l) => { (l as GLTFLoader).setMeshoptDecoder(MeshoptDecoder); });
  const holo = mode === 'holo';
  const made = useMemo(() => {
    const box = new THREE.Box3().setFromObject(gltf.scene);
    const mat = new THREE.ShaderMaterial({vertexShader: GHOST_VERT, fragmentShader: GHOST_FRAG, transparent: true, depthWrite: false, depthTest: !over,
      side: holo ? THREE.FrontSide : THREE.DoubleSide, blending: holo ? THREE.NormalBlending : THREE.AdditiveBlending,
      uniforms: {uColor: {value: new THREE.Color(color)}, uT: {value: 0}, uFill: {value: holo ? 0.05 : 0.022}, uRim: {value: holo ? 0.85 : 0.5},   /* x-ray: many layers add up, keep each faint */ uGlow: {value: 1}, uHolo: {value: holo ? 1 : 0},
        uY0: {value: box.min.y}, uH: {value: Math.max(0.5, box.max.y - box.min.y)}}});
    const line = new THREE.LineBasicMaterial({color: new THREE.Color(color).multiplyScalar(holo ? 1.2 : 1.3), transparent: true, opacity: holo ? 0.55 : 0.5,
      blending: THREE.AdditiveBlending, depthWrite: false, depthTest: !over});
    const o = gltf.scene.clone(true), meshes: THREE.Mesh[] = [];
    o.traverse((c) => { if ((c as THREE.Mesh).isMesh) meshes.push(c as THREE.Mesh); });
    for (const m of meshes) {
      m.material = mat; m.castShadow = m.receiveShadow = false; m.renderOrder = 7;
      if (edges) { const k = m.geometry.uuid; if (!EDGES.has(k)) EDGES.set(k, new THREE.EdgesGeometry(m.geometry, 40));
        const l = new THREE.LineSegments(EDGES.get(k)!, line); l.renderOrder = 8; m.add(l); }
    }
    // a depth-only copy: hologram = BEFORE the colour, so only the nearest surface shows; x-ray = AFTER it (all the inside
    // still shows), only so depth of field / AO see the ghost where it stands (else it blurs like the sky behind it)
    let pre: THREE.Object3D | null = null;
    if (!over) { pre = gltf.scene.clone(true); const dm = new THREE.MeshBasicMaterial({colorWrite: false, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
      pre.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.material = dm; m.renderOrder = holo ? 6 : 9; m.castShadow = m.receiveShadow = false; } }); }
    return {o, pre, mat, box};
  }, [gltf, holo, over, edges, color]);
  const k = (PACK_SCALE[name.split('/')[0]] ?? 1) * s, U = made.mat.uniforms;
  U.uT.value = f / 30; U.uGlow.value = glow; U.uY0.value = p[1] + k * made.box.min.y; U.uH.value = Math.max(0.5, k * (made.box.max.y - made.box.min.y));
  return <NoInkG><group position={p} rotation={[0, ry, 0]} scale={[k, k, k]}>{made.pre && <primitive object={made.pre} />}<primitive object={made.o} /></group></NoInkG>;
};

// =====================================================================================================================
// ROUTE LINE: a dashed line along points that draws itself (top-down map inserts), a moving dot at its head, an X at the end.
// =====================================================================================================================
const ROUTE_VERT = /* glsl */ `
attribute float aU; attribute float aV;
varying float vU; varying float vV;
void main() { vU = aU; vV = aV; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ROUTE_FRAG = /* glsl */ `
uniform float uL; uniform float uDash; uniform float uGap; uniform float uW; uniform vec3 uColor; uniform float uAlpha;
varying float vU; varying float vV;
void main() {
  if (vU > uL) discard;
  float hw = uW * 0.5, on = uDash * (1.0 - uGap), x = mod(vU, uDash);
  float cx = clamp(x, hw, max(hw, on - hw)), d = length(vec2(x - cx, vV * hw)) - hw;   // rounded dash (capsule)
  float a = (1.0 - smoothstep(-hw * 0.3, 0.0, d)) * uAlpha;
  if (a < 0.01) discard;
  gl_FragColor = vec4(uColor, a);
}`;
const DISC_FRAG = /* glsl */ `
uniform vec3 uColor; uniform vec3 uRim; uniform float uAlpha;
varying vec2 vUv;
void main() { float r = length(vUv); if (r > 1.0) discard; gl_FragColor = vec4(mix(uColor, uRim, smoothstep(0.62, 0.7, r)), uAlpha * (1.0 - smoothstep(0.92, 1.0, r))); }`;
const FLAT_VERT = /* glsl */ `varying vec2 vUv; void main() { vUv = position.xy * 2.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
export type RouteP = {pts: V3[]; f: number; start?: number; dur?: number; color?: string; width?: number; dash?: number; gap?: number; smooth?: boolean;
  up?: V3; dot?: boolean; dotColor?: string; end?: 'x' | null; lift?: number};
/** `pts` in parent space (on a map lying flat: y = the map top); draws from frame `start` over `dur` frames; `dash` = dash
 *  period (m), `gap` = gap share of it; `up` = the map's normal */
export const RouteLine: React.FC<RouteP> = ({pts, f, start = 0, dur = 60, color = '#d8322a', width = 0.12, dash = 0.5, gap = 0.45, smooth = true, up = [0, 1, 0], dot = true, dotColor = '#ffffff', end = 'x', lift = 0.012}) => {
  const key = JSON.stringify([pts, smooth, up, width, lift]);
  const made = useMemo(() => {
    const P = pts.map((q) => new THREE.Vector3(...q)), N = new THREE.Vector3(...up).normalize();
    let L0 = 0; for (let i = 1; i < P.length; i++) L0 += P[i].distanceTo(P[i - 1]);
    const ns = Math.max(2, Math.min(2000, Math.ceil(L0 / 0.04)));
    const S: THREE.Vector3[] = smooth && P.length > 2 ? new THREE.CatmullRomCurve3(P, false, 'centripetal').getSpacedPoints(ns) : [P[0]];
    if (!(smooth && P.length > 2)) for (let i = 1; i < P.length; i++) { const m = Math.max(1, Math.ceil(P[i].distanceTo(P[i - 1]) / 0.04));
      for (let k = 1; k <= m; k++) S.push(P[i - 1].clone().lerp(P[i], k / m)); }
    const cum = [0]; for (let i = 1; i < S.length; i++) cum.push(cum[i - 1] + S[i].distanceTo(S[i - 1]));
    const pos = new Float32Array(S.length * 6), aU = new Float32Array(S.length * 2), aV = new Float32Array(S.length * 2), idx: number[] = [];
    for (let i = 0; i < S.length; i++) {
      const T = S[Math.min(S.length - 1, i + 1)].clone().sub(S[Math.max(0, i - 1)]).normalize(), sd = new THREE.Vector3().crossVectors(T, N).normalize().multiplyScalar(width * 0.5);
      const c = S[i].clone().addScaledVector(N, lift);
      pos.set([c.x + sd.x, c.y + sd.y, c.z + sd.z, c.x - sd.x, c.y - sd.y, c.z - sd.z], i * 6); aU.set([cum[i], cum[i]], i * 2); aV.set([1, -1], i * 2);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(aU, 1));
    g.setAttribute('aV', new THREE.BufferAttribute(aV, 1)); g.setIndex(idx);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N);
    return {g, S, cum, L: cum[cum.length - 1], q, N};
  }, [key]);   // eslint-disable-line react-hooks/exhaustive-deps
  const mats = useMemo(() => ({
    line: new THREE.ShaderMaterial({vertexShader: ROUTE_VERT, fragmentShader: ROUTE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {uL: {value: 0}, uDash: {value: 0.5}, uGap: {value: 0.45}, uW: {value: 0.12}, uColor: {value: new THREE.Color()}, uAlpha: {value: 1}}}),
    dot: new THREE.ShaderMaterial({vertexShader: FLAT_VERT, fragmentShader: DISC_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: {uColor: {value: new THREE.Color()}, uRim: {value: new THREE.Color()}, uAlpha: {value: 1}}}),
    x: new THREE.MeshBasicMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide}),
  }), []);
  const p = sat((f - start) / Math.max(1, dur)), e = p * p * (3 - 2 * p), Ld = e * made.L;
  const u = mats.line.uniforms; u.uL.value = f < start ? -1 : Ld; u.uDash.value = dash; u.uGap.value = gap; u.uW.value = width; (u.uColor.value as THREE.Color).set(color);
  (mats.dot.uniforms.uColor.value as THREE.Color).set(color); (mats.dot.uniforms.uRim.value as THREE.Color).set(dotColor); mats.x.color.set(color);
  // the head: the point at drawn length Ld along the sampled curve
  let i = 1; while (i < made.cum.length - 1 && made.cum[i] < Ld) i++;
  const k = (Ld - made.cum[i - 1]) / Math.max(1e-6, made.cum[i] - made.cum[i - 1]), head = made.S[i - 1].clone().lerp(made.S[i], sat(k)).addScaledVector(made.N, 0.02 + lift);
  const age = (f - start - dur) / 30, xk = end === 'x' && age > 0 ? Math.min(1, age / 0.18) * (1 + 0.25 * Math.sin(Math.min(1, age / 0.3) * Math.PI)) : 0;
  const tail = made.S[made.S.length - 1].clone().addScaledVector(made.N, 0.025 + lift), r = width * 1.5;
  return <NoInkG>
    <mesh geometry={made.g} material={mats.line} frustumCulled={false} renderOrder={6} />
    {dot && f >= start && xk === 0 && <mesh geometry={QUAD} material={mats.dot} position={head} quaternion={made.q} scale={[r * 2 * (1 + 0.12 * Math.sin(f * 0.5)), r * 2 * (1 + 0.12 * Math.sin(f * 0.5)), 1]} renderOrder={7} />}
    {xk > 0 && <group position={tail} quaternion={made.q} scale={[xk, xk, xk]}>
      {[Math.PI / 4, -Math.PI / 4].map((a) => <mesh key={a} geometry={QUAD} material={mats.x} rotation={[0, 0, a]} scale={[width * 7, width * 1.6, 1]} renderOrder={7} />)}
    </group>}
  </NoInkG>;
};
