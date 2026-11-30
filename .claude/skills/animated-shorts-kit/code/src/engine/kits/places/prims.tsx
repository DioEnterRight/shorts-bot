// ENGINE kits/places: shared primitives for the data-driven places + parametric "things" (props any model can name).
// Flat toon materials on the kit's ramp + an inverted-hull ink outline, so sets read like the painted cartoon references.
import React from 'react';
import * as THREE from 'three';
import {LOOK_RAMP} from '../../look/look';

export type V3 = [number, number, number];
export const INK = '#24152a';   // style_spec.json ink: warm dark plum (measured on the references)

const mats = new Map<string, THREE.Material>();
/** toon material by colour (cached); `tex` adds a canvas map */
export const toonMat = (col: string, tex?: THREE.Texture, key = '') => {
  const k = col + key + (tex ? tex.uuid : '');
  if (!mats.has(k)) mats.set(k, new THREE.MeshToonMaterial({color: col, map: tex ?? null, gradientMap: LOOK_RAMP}));
  return mats.get(k)!;
};
/** ink outline: back faces pushed out along the normal (screen-stable width in metres) */
const inkMats = new Map<number, THREE.ShaderMaterial>();
export const inkMat = (w = 0.018) => {
  if (!inkMats.has(w)) inkMats.set(w, new THREE.ShaderMaterial({
    side: THREE.BackSide, uniforms: {w: {value: w}, c: {value: new THREE.Color(INK)}},
    vertexShader: 'uniform float w; void main(){ vec3 p = position + normalize(normal) * w; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }'}));
  return inkMats.get(w)!;
};

const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  cyl: new THREE.CylinderGeometry(0.5, 0.5, 1, 18),
  cyl8: new THREE.CylinderGeometry(0.5, 0.5, 1, 8),
  cone: new THREE.ConeGeometry(0.5, 1, 18),
  sph: new THREE.SphereGeometry(0.5, 14, 10),
  hemi: new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
  torus: new THREE.TorusGeometry(0.5, 0.08, 8, 20),
  plane: new THREE.PlaneGeometry(1, 1),
};
// boxes need smooth normals for a clean hull outline
const boxSmooth = (() => { const g = new THREE.BoxGeometry(1, 1, 1); g.deleteAttribute('normal'); const p = g.attributes.position; const n = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).normalize(); n.set([v.x, v.y, v.z], i * 3); } g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return g; })();

type MP = {p?: V3; s?: V3; r?: V3; c: string; ink?: number | false; tex?: THREE.Texture; shadow?: boolean};
const Mesh: React.FC<MP & {g: THREE.BufferGeometry; hull?: THREE.BufferGeometry}> = ({g, hull, p = [0, 0, 0], s = [1, 1, 1], r = [0, 0, 0], c, ink = 0.012, tex, shadow = true}) => (
  <group position={p} rotation={r} scale={s}>
    <mesh geometry={g} material={toonMat(c, tex)} castShadow={shadow} receiveShadow />
    {ink !== false && <mesh geometry={hull ?? g} material={inkMat(ink / Math.max(0.05, Math.min(s[0], s[1], s[2])))} />}
  </group>
);
/** box with its BOTTOM at p (y up) */
export const Box: React.FC<MP> = (q) => <Mesh {...q} g={G.box} hull={boxSmooth} p={[q.p?.[0] ?? 0, (q.p?.[1] ?? 0) + (q.s?.[1] ?? 1) / 2, q.p?.[2] ?? 0]} />;
/** box centred at p */
export const BoxC: React.FC<MP> = (q) => <Mesh {...q} g={G.box} hull={boxSmooth} />;
export const Cyl: React.FC<MP & {n8?: boolean}> = (q) => <Mesh {...q} g={q.n8 ? G.cyl8 : G.cyl} p={[q.p?.[0] ?? 0, (q.p?.[1] ?? 0) + (q.s?.[1] ?? 1) / 2, q.p?.[2] ?? 0]} />;
export const CylC: React.FC<MP> = (q) => <Mesh {...q} g={G.cyl} />;
export const Cone: React.FC<MP> = (q) => <Mesh {...q} g={G.cone} p={[q.p?.[0] ?? 0, (q.p?.[1] ?? 0) + (q.s?.[1] ?? 1) / 2, q.p?.[2] ?? 0]} />;
export const Sph: React.FC<MP> = (q) => <Mesh {...q} g={G.sph} />;
export const Hemi: React.FC<MP> = (q) => <Mesh {...q} g={G.hemi} />;
export const Torus: React.FC<MP> = (q) => <Mesh {...q} g={G.torus} />;
/** flat textured card (signs, labels, painted backdrops); faces +z */
export const Card: React.FC<{p: V3; w: number; h: number; tex: THREE.Texture; r?: V3; basic?: boolean; transparent?: boolean}> = ({p, w, h, tex, r = [0, 0, 0], basic, transparent}) => (
  <mesh geometry={G.plane} position={p} rotation={r} scale={[w, h, 1]} receiveShadow={!basic}>
    {basic ? <meshBasicMaterial map={tex} transparent={transparent} toneMapped={false} /> : <meshToonMaterial map={tex} gradientMap={LOOK_RAMP} transparent={transparent} alphaTest={transparent ? 0.4 : 0} />}
  </mesh>
);

// ---------- canvas textures ----------
const texCache = new Map<string, THREE.Texture>();
export const canvasTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]) => {
  if (texCache.has(key)) return texCache.get(key)!;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!; g.lineJoin = 'round'; draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  texCache.set(key, t); return t;
};
export const FONT = '"Poppins", "Archivo Black", "Arial Black", Impact, sans-serif';
/** sign board texture: Roman text only (the channel's screen-script lock applies to in-world text too) */
export const signTex = (text: string, bg = '#f6e7b4', fg = INK, border = INK) => canvasTex(`sign:${text}:${bg}:${fg}`, 512, 160, (g) => {
  g.fillStyle = bg; g.fillRect(0, 0, 512, 160); g.lineWidth = 12; g.strokeStyle = border; g.strokeRect(6, 6, 500, 148);
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; let fs = 92; g.font = `900 ${fs}px ${FONT}`;
  while (g.measureText(text).width > 460 && fs > 20) { fs -= 4; g.font = `900 ${fs}px ${FONT}`; }
  g.fillText(text, 256, 84);
});
export const R = (s: number) => () => ((s = (s * 16807 + 11) % 2147483647) / 2147483647);
export const shade = (hex: string, k: number) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
