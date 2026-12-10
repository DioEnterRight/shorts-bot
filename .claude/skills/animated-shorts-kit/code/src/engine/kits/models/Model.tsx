// ENGINE kits/models: KayKit CC0 3D models (public/models, list in library/environments/MODELS.md) placed in any set.
// Re-shaded with the kit's flat toon ramp (keeps each model's palette texture), so they match the hand-built sets.
import React from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {staticFile, useCurrentFrame} from 'remotion';
import {LOOK_RAMP} from '../../look/look';
import {STYLE} from '../../look/style';
import INDEX from '../../../../public/models/index.json';

type V3 = [number, number, number];
/** a part value: a number, or keyframes [[set frame, value], ...] (eased between keys, held outside them) */
export type PoseV = number | [number, number][];
/** moving parts (Blender library, blender/lib.py part blocks): keys are part names ('door_front', 'turret'), their
 *  group ('door', 'wheel', 'hatch') or 'drive' (metres driven forward along the model's +X: the model moves and its
 *  wheels/tracks roll). hinge/slide 0..1 (closed..open; a part with no value stays as built), turn degrees,
 *  spin turns (rotors, propellers) */
export type Pose = Record<string, PoseV>;
/** a placed model: name = 'pack/model' (e.g. 'dungeon/chest_gold'), p = floor position, ry = yaw, s = scale x the pack default */
export type ModelP = {name: string; p: V3; ry?: number; s?: number; tint?: string; pose?: Pose; spec?: MadeSpec};
/** a model the director MADE when the library had none (plan.py made_spec: clamped primitives, kit metres, Y up, front +Z) */
export type MadeShape = {s: string; at: number[]; size: number[]; rot?: number[]; color: string; rough: number; metal: number; glow?: number; part?: string};
export type MadeSpec = {id: string; what?: string; words?: string[]; by?: string; size?: number[]; shapes: MadeShape[];
  parts?: Record<string, {kind: string; pivot: number[]; axis: number[]; lo: number; hi: number; group?: string; radius?: number}>};

/** pack scales that match the kit's characters (a standing person is ~1.5 m) */
export const PACK_SCALE: Record<string, number> = {made: 1, city: 3.3, furniture: 0.45, restaurant: 0.45, dungeon: 0.33, graveyard: 1.3, pirate: 0.7, blend: 1};   // graveyard, pirate: Kenney CC0; blend: our Blender library (skill blender/), already kit metres

export const modelUrl = (name: string) => {
  const f = (INDEX as Record<string, string>)[name];
  if (!f) throw new Error(`unknown model ${name} (see library/environments/MODELS.md)`);
  return staticFile('models/' + f);
};

const toon = new Map<string, THREE.Material>();
const pbr = new Map<string, THREE.MeshStandardMaterial>();
/** 'reel' look (look/style.ts): every model keeps smooth PBR shading under the sky environment (look/reelEnv): metals
 *  reflect (gold trims, steel), painted parts get a clear coat (the reels' glossy toy paint); packs without our Blender
 *  materials (KayKit / Kenney palette textures) become a soft satin so the whole frame is one look */
function pbrOf(m: THREE.Material, tint?: string, ours = true) {
  const s = m as THREE.MeshStandardMaterial, key = s.uuid + (tint ?? '') + (ours ? '' : '~');
  if (!pbr.has(key)) {
    const metal = ours ? (s.metalness ?? 0) : 0, rough = ours ? Math.max(s.roughness ?? 0.5, 0.12) : 0.62;
    const c = metal < 0.5 && rough < 0.6 && !s.transparent
      ? new THREE.MeshPhysicalMaterial({clearcoat: 0.55, clearcoatRoughness: 0.18}) : new THREE.MeshStandardMaterial();
    THREE.MeshStandardMaterial.prototype.copy.call(c, s);
    if ((c as THREE.MeshPhysicalMaterial).isMeshPhysicalMaterial) c.defines = {STANDARD: '', PHYSICAL: ''};   // Standard.copy drops PHYSICAL
    if (tint) c.color.set(tint);
    c.metalness = metal; c.roughness = rough; c.envMapIntensity = metal > 0.5 ? 1.25 : 1;
    c.emissiveIntensity = Math.min(s.emissiveIntensity ?? 1, 2.5); pbr.set(key, c);
  }
  return pbr.get(key)!;
}
function toonOf(m: THREE.Material, tint?: string) {
  const src = m as THREE.MeshStandardMaterial, glow = src.emissive && src.emissive.getHex() !== 0;
  const key = (src.map?.uuid ?? '#' + src.color?.getHexString()) + (tint ?? '') + (glow ? '*' + src.emissive.getHexString() : '');
  // emissive (lamps, lit windows, screens of the Blender library) is kept: the kit's bloom picks it up
  if (!toon.has(key)) toon.set(key, new THREE.MeshToonMaterial({map: src.map ?? null, color: tint ?? (src.map ? '#ffffff' : src.color), gradientMap: LOOK_RAMP,
    ...(glow ? {emissive: src.emissive.clone(), emissiveIntensity: Math.min(src.emissiveIntensity ?? 1, 2.5)} : {})}));
  return toon.get(key)!;
}

const ease = (t: number) => t * t * (3 - 2 * t);
/** value of a pose entry at set frame f: pure function of f (render-farm chunks start anywhere) */
export function poseAt(v: PoseV | undefined, f: number): number | undefined {
  if (v === undefined) return undefined;
  if (typeof v === 'number') return v;
  if (!v.length) return undefined;
  if (f <= v[0][0]) return v[0][1];
  for (let i = 1; i < v.length; i++) {
    const [f1, v1] = v[i], [f0, v0] = v[i - 1];
    if (f <= f1) return f1 <= f0 ? v1 : v0 + (v1 - v0) * ease((f - f0) / (f1 - f0));
  }
  return v[v.length - 1][1];
}

type Part = {node: THREE.Object3D; name: string; group: string; kind: string; axis: THREE.Vector3; lo: number; hi: number;
  radius: number; pitch: number; q0: THREE.Quaternion; p0: THREE.Vector3; morph: THREE.Mesh[]};
/** the GLB's movable nodes (glTF extras kit_kind/kit_group/kit_axis/... written by blender/lib.py export) */
function partsOf(o: THREE.Object3D): Part[] {
  const out: Part[] = [];
  o.traverse((n) => { const u = n.userData; if (!u?.kit_kind) return;
    const morph: THREE.Mesh[] = [];
    n.traverse((c) => { const me = c as THREE.Mesh; if (me.isMesh && me.morphTargetInfluences?.length && (c === n || c.parent === n)) morph.push(me); });
    out.push({node: n, name: n.name.replace(/^p_/, ''), group: u.kit_group ?? '', kind: u.kit_kind, axis: new THREE.Vector3(...(u.kit_axis ?? [0, 1, 0])).normalize(),
      lo: u.kit_lo ?? 0, hi: u.kit_hi ?? 90, radius: u.kit_radius ?? 0.5, pitch: u.kit_pitch ?? 0.15, q0: n.quaternion.clone(), p0: n.position.clone(), morph}); });
  return out;
}
const _q = new THREE.Quaternion();
const DEG = Math.PI / 180;
/** set every part absolutely from its rest transform (deterministic per frame) */
function applyPose(parts: Part[], pose: Pose | undefined, f: number) {
  const drive = poseAt(pose?.drive, f) ?? 0;
  for (const p of parts) {
    const v = poseAt(pose?.[p.name] ?? pose?.[p.group], f);
    let ang = 0, off = 0;
    if (p.kind === 'spin') ang = (p.group === 'wheel' ? drive / p.radius : 0) + (v ?? 0) * 2 * Math.PI;
    else if (p.kind === 'hinge') ang = v === undefined ? 0 : (p.lo + Math.min(1, Math.max(0, v)) * (p.hi - p.lo)) * DEG;   // unposed: as built
    else if (p.kind === 'turn') ang = Math.min(p.hi, Math.max(p.lo, v ?? 0)) * DEG;
    else if (p.kind === 'slide') off = Math.min(1, Math.max(0, v ?? 0)) * p.hi;
    else if (p.kind === 'track') { const k = ((drive / p.pitch) % 1 + 1) % 1; for (const me of p.morph) me.morphTargetInfluences![0] = k; }
    p.node.quaternion.copy(p.q0).multiply(_q.setFromAxisAngle(p.axis, ang));
    p.node.position.copy(p.p0).addScaledVector(p.axis, off);
  }
}

let _wedge: THREE.BufferGeometry | null = null;
/** a ramp prism: 1 x 1 x 1, full height at the back (-Z), down to the floor at the front (+Z) */
function wedgeGeo() {
  if (_wedge) return _wedge;
  const v = [[-0.5, -0.5, -0.5], [0.5, -0.5, -0.5], [0.5, -0.5, 0.5], [-0.5, -0.5, 0.5], [-0.5, 0.5, -0.5], [0.5, 0.5, -0.5]];
  const f = [[0, 1, 2], [0, 2, 3], [0, 4, 5], [0, 5, 1], [3, 2, 5], [3, 5, 4], [0, 3, 4], [1, 5, 2]];
  const pos: number[] = [];
  for (const t of f) for (const i of t) pos.push(...v[i]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return (_wedge = g);
}
const GEO: Record<string, () => THREE.BufferGeometry> = {
  box: () => new THREE.BoxGeometry(1, 1, 1), cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 28), cone: () => new THREE.ConeGeometry(0.5, 1, 28),
  sphere: () => new THREE.SphereGeometry(0.5, 28, 18), capsule: () => new THREE.CapsuleGeometry(0.25, 0.5, 8, 20).scale(2, 1, 2),
  torus: () => new THREE.TorusGeometry(0.4, 0.1, 14, 36).rotateX(Math.PI / 2).scale(1, 5, 1), wedge: wedgeGeo,
};
const geoCache = new Map<string, THREE.BufferGeometry>();
const madeMat = new Map<string, THREE.Material>();
function matOf(sh: MadeShape) {
  const key = [sh.color, sh.rough, sh.metal, sh.glow ?? 0, STYLE].join('|');
  if (!madeMat.has(key)) {
    const glow = sh.glow ? {emissive: new THREE.Color(sh.color), emissiveIntensity: Math.min(2.5, sh.glow)} : {};
    madeMat.set(key, STYLE === 'reel'
      ? (sh.metal < 0.5 && sh.rough < 0.6 ? new THREE.MeshPhysicalMaterial({color: sh.color, roughness: sh.rough, metalness: sh.metal, clearcoat: 0.55, clearcoatRoughness: 0.18, ...glow})
        : new THREE.MeshStandardMaterial({color: sh.color, roughness: sh.rough, metalness: sh.metal, envMapIntensity: sh.metal > 0.5 ? 1.25 : 1, ...glow}))
      : new THREE.MeshToonMaterial({color: sh.color, gradientMap: LOOK_RAMP, ...glow}));
  }
  return madeMat.get(key)!;
}
/** the made model's object tree: one group per part on its pivot (same kit_* userData as a Blender GLB, so the pose
 *  driver is the same), shapes under their part */
function buildMade(spec: MadeSpec): THREE.Group {
  const root = new THREE.Group(), grp: Record<string, THREE.Group> = {};
  for (const [n, p] of Object.entries(spec.parts ?? {})) {
    const g = new THREE.Group(); g.name = 'p_' + n; g.position.set(p.pivot[0], p.pivot[1], p.pivot[2]);
    g.userData = {kit_kind: p.kind, kit_group: p.group ?? n, kit_axis: p.axis, kit_lo: p.lo, kit_hi: p.hi, kit_radius: p.radius ?? 0.3};
    root.add(g); grp[n] = g;
  }
  for (const sh of spec.shapes) {
    if (!GEO[sh.s]) continue;
    if (!geoCache.has(sh.s)) geoCache.set(sh.s, GEO[sh.s]());
    const me = new THREE.Mesh(geoCache.get(sh.s)!, matOf(sh)), host = sh.part && grp[sh.part] ? grp[sh.part] : root;
    me.position.set(sh.at[0] - host.position.x, sh.at[1] - host.position.y, sh.at[2] - host.position.z);
    me.scale.set(sh.size[0], sh.size[1], sh.size[2]);
    if (sh.rot) me.rotation.set(sh.rot[0] * DEG, sh.rot[1] * DEG, sh.rot[2] * DEG);
    me.castShadow = me.receiveShadow = true;
    host.add(me);
  }
  return root;
}

const Made: React.FC<{m: ModelP; f?: number}> = ({m, f}) => {
  const frame = useCurrentFrame();
  const obj = React.useMemo(() => buildMade(m.spec!), [m.spec]);
  const parts = React.useMemo(() => partsOf(obj), [obj]);
  return <Placed m={m} obj={obj} parts={parts} t={f ?? frame} />;
};

/** place a model and apply its pose: 'drive' moves it along its own +X (vehicles face +X), so wheels/tracks and travel agree */
const Placed: React.FC<{m: ModelP; obj: THREE.Object3D; parts: Part[]; t: number}> = ({m, obj, parts, t}) => {
  applyPose(parts, m.pose, t);
  const k = (PACK_SCALE[m.name.split('/')[0]] ?? 1) * (m.s ?? 1), ry = m.ry ?? 0;
  const d = (poseAt(m.pose?.drive, t) ?? 0) * k;
  const p: V3 = d ? [m.p[0] + Math.cos(ry) * d, m.p[1], m.p[2] - Math.sin(ry) * d] : m.p;
  return <primitive object={obj} position={p} rotation={[0, ry, 0]} scale={[k, k, k]} />;
};

export const Model: React.FC<{m: ModelP; f?: number}> = (props) => props.m.spec ? <Made {...props} /> : <GlbModel {...props} />;

const GlbModel: React.FC<{m: ModelP; f?: number}> = ({m, f}) => {
  const frame = useCurrentFrame();
  // blend/* GLBs are EXT_meshopt_compression (half the size); the decoder is three's bundled JS/wasm, no extra file
  const gltf = useLoader(GLTFLoader, modelUrl(m.name), (l) => { (l as GLTFLoader).setMeshoptDecoder(MeshoptDecoder); });
  const obj = React.useMemo(() => {
    const o = gltf.scene.clone(true);
    o.traverse((c) => { const mesh = c as THREE.Mesh; if (!mesh.isMesh) return;
      const ours = m.name.startsWith('blend/');
      const re = STYLE === 'reel' ? (x: THREE.Material, t?: string) => pbrOf(x, t, ours) : toonOf;
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map((x) => re(x, m.tint)) : re(mesh.material, m.tint);
      mesh.castShadow = mesh.receiveShadow = true; });
    return o;
  }, [gltf, m.tint]);
  const parts = React.useMemo(() => partsOf(obj), [obj]);
  return <Placed m={m} obj={obj} parts={parts} t={f ?? frame} />;
};

export const Models: React.FC<{list: ModelP[]; f?: number}> = ({list, f}) => <>{list.map((m, i) => <Model key={i + m.name} m={m} f={f} />)}</>;
