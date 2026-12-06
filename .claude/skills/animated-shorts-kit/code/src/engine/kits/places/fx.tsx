// ENGINE kits/places/fx: weather and atmosphere particles (13_REFERENCE_BLUEPRINT G3) on the GPU. Every particle's
// position is a pure function of its seed and the frame (no simulation state), so any frame renders alone and farm
// chunks join seamlessly. Rain / snow / dust live in a box that wraps round an origin (the camera, or a room), so the
// particles stay put in the world while the camera moves. Steam rises from a fixed point. Soft sprites, depth-tested
// against the set, never written to depth, and hidden while the ink pass draws its world normals / depth (like the
// drawn cards), so no particle ever gets an ink outline.
import React, {useCallback, useMemo, useRef} from 'react';
import * as THREE from 'three';
import {useThree} from '@react-three/fiber';
import {CARD_ROOTS} from '../../chars/card/CardChar';
import {R} from './prims';
import {SmokeColumn, Explosion, SoundRings} from './fx_more';
export {Explosion, SmokeColumn, SoundRings, SpeedStreaks, SpeedLines, Ghost, RouteLine, EXPLOSION_SECONDS} from './fx_more';   // reel VFX shapes (14_REEL_LOOK §6)

export type FxKind = 'rain' | 'snow' | 'dust' | 'steam' | 'smoke' | 'fire' | 'sparks' | 'embers';   // smoke..embers: reel VFX emitters (14_REEL_LOOK §6); shapes (explosion, rings, ...) in fx_more
type Preset = {n: number; size: [number, number, number]; vel: [number, number, number]; sway: number; pt: number; color: string;
  alpha: number; far: number; add?: boolean; life?: number; g0?: number; g1?: number; grav?: number; color2?: string};   // emitters: life s, size grow g0->g1, gravity, colour at end of life
const PRESET: Record<FxKind, Preset> = {
  rain: {n: 5600, size: [30, 14, 30], vel: [0.6, -11, 0], sway: 0, pt: 0.32, color: '#cfdaf0', alpha: 0.38, far: 15},   // far <= half box: no pop at the wrap edge
  snow: {n: 4900, size: [28, 12, 28], vel: [0.25, -0.85, 0.1], sway: 0.35, pt: 0.05, color: '#ffffff', alpha: 0.9, far: 14},
  dust: {n: 260, size: [9, 3.4, 8], vel: [0.04, 0.015, -0.02], sway: 0.12, pt: 0.022, color: '#ffe6b0', alpha: 0.75, far: 14, add: true},
  steam: {n: 30, size: [0.14, 0.9, 0.14], vel: [0, 0, 0], sway: 0.05, pt: 0.2, color: '#f6f4f0', alpha: 0.5, far: 20},
  smoke: {n: 46, size: [0.5, 5.0, 0.5], vel: [0, 0, 0], sway: 0.18, pt: 0.9, color: '#3a3a3e', alpha: 0.78, far: 60, life: 4.5, g0: 0.5, g1: 3.2, color2: '#6a6a70'},     // black fire smoke column
  fire: {n: 110, size: [0.45, 1.1, 0.45], vel: [0, 0, 0], sway: 0.05, pt: 0.15, color: '#ffd24a', alpha: 0.7, far: 40, add: true, life: 0.9, g0: 1.2, g1: 0.25, color2: '#e2401a'},
  sparks: {n: 60, size: [3.2, 3.0, 3.2], vel: [0, 0, 0], sway: 0, pt: 0.05, color: '#fff2b0', alpha: 1.0, far: 30, add: true, life: 0.7, g0: 1.0, g1: 0.4, grav: 2.4, color2: '#ff8a20'},
  embers: {n: 40, size: [1.2, 3.5, 1.2], vel: [0, 0, 0], sway: 0.25, pt: 0.05, color: '#ffb040', alpha: 0.95, far: 30, add: true, life: 3.0, g0: 1.0, g1: 0.5, color2: '#ff5a1a'},
};
const KIND_ID: Record<FxKind, number> = {rain: 0, snow: 1, dust: 2, steam: 3, smoke: 4, fire: 5, sparks: 6, embers: 7};

const VERT = /* glsl */ `
attribute vec4 seed;
uniform float uT; uniform vec3 uOrigin; uniform vec3 uSize; uniform vec3 uVel; uniform float uSway; uniform float uPt;
uniform float uPx; uniform float uFar; uniform float uAlpha; uniform int uKind;
uniform float uLife; uniform float uG0; uniform float uG1; uniform float uGrav;
varying float vA; varying float vPh;
void main() {
  vec3 p; float grow = 1.0; vA = uAlpha; vPh = 0.0;
  if (uKind >= 3) {                       // emitters (steam, smoke, fire, sparks, embers): a puff rises, grows / shrinks, fades over its life
    float ph = fract(uT / uLife + seed.w); vPh = ph;
    p = uOrigin + vec3((seed.x - 0.5) * uSize.x + sin(uT * 1.3 + seed.y * 6.283) * uSway * ph * 3.0, ph * uSize.y * (0.7 + 0.6 * seed.y),
                       (seed.z - 0.5) * uSize.z + cos(uT * 1.1 + seed.y * 6.283) * uSway * ph * 2.0);
    if (uGrav > 0.0) p = uOrigin + vec3((seed.x - 0.5) * uSize.x * ph, ph * uSize.y * (0.4 + seed.y) - uGrav * ph * ph * uLife * uLife * 4.0, (seed.z - 0.5) * uSize.z * ph);   // sparks: thrown and falling
    grow = uG0 + ph * (uG1 - uG0); vA *= sin(ph * 3.14159);
  } else {                                // rain / snow / dust: world-stable, wrapping round uOrigin
    vec3 q = seed.xyz * uSize + uVel * uT;
    q.x += sin(uT * 0.9 + seed.w * 6.283) * uSway; q.z += cos(uT * 0.7 + seed.w * 6.283) * uSway;
    p = uOrigin + mod(q - uOrigin + 0.5 * uSize, uSize) - 0.5 * uSize;
    if (uKind == 2) vA *= 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uT * (1.5 + 2.5 * seed.w) + seed.x * 40.0), 3.0);   // glints
    if (uKind == 1) grow = 0.6 + 0.8 * seed.w;
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float d = -mv.z;
  vA *= (1.0 - smoothstep(uFar * 0.55, uFar, d)) * smoothstep(uKind <= 1 ? 1.4 : 0.35, uKind == 0 ? 4.0 : uKind == 1 ? 2.6 : 1.1, d);   // nothing smears the lens
  gl_PointSize = clamp(uPt * grow * uPx / max(d, 0.1), 1.0, 96.0);
}`;
const FRAG = /* glsl */ `
uniform vec3 uColor; uniform vec3 uColor2; uniform int uKind;
varying float vA; varying float vPh;
void main() {
  vec2 c = gl_PointCoord - 0.5; float a;
  if (uKind == 0) a = (1.0 - smoothstep(0.012, 0.035, abs(c.x))) * (1.0 - smoothstep(0.25, 0.5, abs(c.y)));   // streak
  else a = 1.0 - smoothstep(uKind == 3 ? 0.05 : 0.18, 0.5, length(c));                                         // soft disc
  if (a * vA < 0.003) discard;
  vec3 col = uKind >= 4 ? mix(uColor, uColor2, vPh) : uColor;                     // emitters: colour over life (fire yellow -> red)
  if (uKind == 3 || uKind == 4) col = mix(col, col * 0.62, smoothstep(0.22, 0.42, length(c)));   // steam / smoke: a soft grey rim reads on pale walls
  gl_FragColor = vec4(col, a * vA);
}`;

/** a ref callback that keeps the object out of the ink pass from its first frame (registered at commit, like the cards) */
function useNoInkRef<T extends THREE.Object3D>() {
  const cur = useRef<T | null>(null);
  return useCallback((o: T | null) => { if (cur.current) CARD_ROOTS.delete(cur.current); cur.current = o; if (o) CARD_ROOTS.add(o); }, []);
}

export type FxP = {kind: FxKind; f: number; origin: [number, number, number]; seed?: number; density?: number};
/** one particle system; `origin` = the wrap centre (rain / snow / dust) or the emitter (steam), world or parent space.
 *  'smoke' is drawn as lit puffs (fx_more SmokeColumn): as points it was a thin see-through column (96 px size cap) */
export const Fx: React.FC<FxP> = (p) => p.kind === 'smoke' ? <SmokeColumn f={p.f} origin={p.origin} seed={p.seed} density={p.density} /> : <FxPoints {...p} />;
const FxPoints: React.FC<FxP> = ({kind, f, origin, seed = 1, density = 1}) => {
  const P = PRESET[kind], {size, gl, camera} = useThree(), ref = useNoInkRef<THREE.Points>();
  const geo = useMemo(() => {
    // R wants a positive seed (JS % keeps the sign: a negative seed gave values in (-1, 0])
    const n = Math.max(1, Math.round(P.n * density)), r = R(Math.abs(Math.round(seed * 977 + KIND_ID[kind] * 31)) + 1), s = new Float32Array(n * 4);
    for (let i = 0; i < n * 4; i++) s[i] = r();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));   // moved in the shader
    g.setAttribute('seed', new THREE.BufferAttribute(s, 4));
    return g;
  }, [kind, seed, density, P.n]);
  const mat = useMemo(() => new THREE.ShaderMaterial({vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false,
    blending: P.add ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {uT: {value: 0}, uOrigin: {value: new THREE.Vector3()}, uSize: {value: new THREE.Vector3(...P.size)}, uVel: {value: new THREE.Vector3(...P.vel)},
      uSway: {value: P.sway}, uPt: {value: P.pt}, uPx: {value: 800}, uFar: {value: P.far}, uAlpha: {value: P.alpha}, uKind: {value: KIND_ID[kind]},
      uColor: {value: new THREE.Color(P.color)}, uColor2: {value: new THREE.Color(P.color2 ?? P.color)}, uLife: {value: P.life ?? 2.6},
      uG0: {value: P.g0 ?? 0.45}, uG1: {value: P.g1 ?? 2.25}, uGrav: {value: P.grav ?? 0}}}), [kind]);
  const fov = (camera as THREE.PerspectiveCamera).fov ?? 38;
  mat.uniforms.uT.value = f / 30;
  mat.uniforms.uOrigin.value.set(...origin);
  mat.uniforms.uPx.value = (size.height * gl.getPixelRatio()) / (2 * Math.tan((fov * Math.PI) / 360));
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
};

/** place `fx` elements that sit at a point (places.tsx EMITTERS; the rest is weather round the camera) */
export const POINT_FX = new Set(['steam', 'smoke', 'fire', 'sparks', 'embers', 'explosion', 'rings']);
/** a place's point `fx` element {"el": "fx", "kind", "x", "y", "z", ...} (place space). Emitters: "n" = density.
 *  explosion: "y" default 0 (ground), "s" scale, "at" first blast (s, default 0.5), "every" repeat period (s, 0 = once).
 *  rings: "s" outer radius (m, default 1.2), "every" s between rings, "arc" 0..1, "dir" (rad), "color".
 *  smoke: optional "h" height (m, 6), "w" width (1), "color" / "color2" (light grey = dust / snow spray). */
export const FxAt: React.FC<{e: Record<string, any>; f: number}> = ({e, f}) => {
  const seed = Math.round(e.x * 7 + e.z * 13);
  if (e.kind === 'explosion') {
    const at = (e.at ?? 0.5) * 30, per = (e.every ?? 0) * 30, k = per > 0 && f > at ? Math.floor((f - at) / per) : 0;
    return <Explosion f={f} origin={[e.x, e.y ?? 0, e.z]} start={at + k * per} scale={e.s ?? 1} seed={seed + k * 7} />;
  }
  if (e.kind === 'smoke' && (e.h || e.w || e.color)) return <SmokeColumn f={f} origin={[e.x, e.y ?? 1, e.z]} seed={seed} density={e.n ?? 1} height={e.h ?? 6} width={e.w ?? 1}
    color={e.color ?? '#2b2827'} color2={e.color2 ?? (e.color ? e.color : '#5f5a57')} />;
  if (e.kind === 'rings') return <SoundRings f={f} origin={[e.x, e.y ?? 1, e.z]} scale={e.s ?? 1.2} every={e.every ?? 0.42} arc={e.arc ?? 1} dir={e.dir ?? 0} color={e.color ?? '#ffffff'} />;
  return <Fx kind={e.kind} f={f} origin={[e.x, e.y ?? 1, e.z]} seed={seed} density={e.n ?? 1} />;
};

/** children drawn only as light (shafts, glows): hidden while the ink pass draws world normals / depth, so no outline */
export const NoInk: React.FC<{children: React.ReactNode}> = ({children}) => {
  const ref = useNoInkRef<THREE.Group>();
  return <group ref={ref}>{children}</group>;
};

const WARM_INDOOR = new Set(['interior', 'workshop', 'candle', 'indoor', 'golden']);
/** the weather a place gets by itself: rain under a storm outdoors, dust glints in a warm-lit room */
export function autoFx(indoor: boolean, tod: string): FxKind | null {
  if (!indoor && tod === 'storm') return 'rain';
  if (indoor && WARM_INDOOR.has(tod)) return 'dust';
  return null;
}
