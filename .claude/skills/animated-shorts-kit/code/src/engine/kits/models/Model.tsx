// ENGINE kits/models: KayKit CC0 3D models (public/models, list in library/environments/MODELS.md) placed in any set.
// Re-shaded with the kit's flat toon ramp (keeps each model's palette texture), so they match the hand-built sets.
import React from 'react';
import * as THREE from 'three';
import {useLoader} from '@react-three/fiber';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {staticFile} from 'remotion';
import {LOOK_RAMP} from '../../look/look';
import {STYLE} from '../../look/style';
import INDEX from '../../../../public/models/index.json';

type V3 = [number, number, number];
/** a placed model: name = 'pack/model' (e.g. 'dungeon/chest_gold'), p = floor position, ry = yaw, s = scale x the pack default */
export type ModelP = {name: string; p: V3; ry?: number; s?: number; tint?: string};

/** pack scales that match the kit's characters (a standing person is ~1.5 m) */
export const PACK_SCALE: Record<string, number> = {city: 3.3, furniture: 0.45, restaurant: 0.45, dungeon: 0.33, graveyard: 1.3, pirate: 0.7, blend: 1};   // graveyard, pirate: Kenney CC0; blend: our Blender library (skill blender/), already kit metres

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

export const Model: React.FC<{m: ModelP}> = ({m}) => {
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
  const k = (PACK_SCALE[m.name.split('/')[0]] ?? 1) * (m.s ?? 1);
  return <primitive object={obj} position={m.p} rotation={[0, m.ry ?? 0, 0]} scale={[k, k, k]} />;
};

export const Models: React.FC<{list: ModelP[]}> = ({list}) => <>{list.map((m, i) => <Model key={i + m.name} m={m} />)}</>;
