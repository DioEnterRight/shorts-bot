// Blender renderer input (render/blenderFrame.tsx, pipeline/blender_render.py, tools/blender_look.py): with
// REMOTION_SCENE_DUMP=1 every rendered frame exports its lit 3D WORLD as binary glTF + a JSON sidecar (camera, lights,
// sky, fog, tone mapping), POSTed to REMOTION_SCENE_DUMP_URL (a local receiver: the browser console truncates long lines)
// as f<frame>.glb / f<frame>.json. Cards, particles, glows and contact shadows stay out (the kit draws them over Blender's
// world). The live scene is never changed: a clone is exported. Off in every normal render.
import React from 'react';
import {useThree} from '@react-three/fiber';
import {delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {withoutExtras} from './blenderFrame';

const ENV = typeof process !== 'undefined' ? process.env : ({} as Record<string, string | undefined>);
export const SCENE_DUMP = ENV?.REMOTION_SCENE_DUMP === '1';
const URL_ = ENV?.REMOTION_SCENE_DUMP_URL ?? 'http://127.0.0.1:8765';
const post = (path: string, body: BodyInit) => fetch(URL_ + path, {method: 'POST', mode: 'no-cors', body});
const DONE = new Set<number>();   // a dissolve shows a held frame twice: export it once

const imageOk = (t: THREE.Texture | null | undefined) => {
  const im = t?.image as any;
  return !!im && !(t as any).isRenderTargetTexture && (im instanceof HTMLCanvasElement || im instanceof HTMLImageElement ||
    (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (im.data && im.width && im.height));
};

/** an InstancedMesh with per-instance colours -> one merged Mesh with those colours as vertex colours (glTF's
 *  instancing extension carries transforms only, so the colours would be lost) */
function bakeInstances(root: THREE.Object3D) {
  const list: THREE.InstancedMesh[] = [];
  root.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).instanceColor) list.push(o as THREE.InstancedMesh); });
  for (const im of list) {
    const parts: THREE.BufferGeometry[] = [], mat = new THREE.Matrix4(), col = new THREE.Color();
    const base = im.geometry.clone();   // indexed stays indexed (mergeGeometries keeps it): ~4x smaller dumps
    for (const k of Object.keys(base.attributes)) if (!['position', 'normal', 'uv'].includes(k)) base.deleteAttribute(k);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, mat); im.getColorAt(i, col);
      const g = base.clone().applyMatrix4(mat), n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) c.set([col.r, col.g, col.b], j * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
    }
    if (!parts.length) continue;
    const m = (Array.isArray(im.material) ? im.material[0] : im.material).clone() as THREE.MeshStandardMaterial;
    m.vertexColors = true;
    const mesh = new THREE.Mesh(mergeGeometries(parts), m);
    mesh.name = im.name || 'instances'; mesh.position.copy(im.position); mesh.quaternion.copy(im.quaternion); mesh.scale.copy(im.scale);
    im.parent?.add(mesh); im.parent?.remove(im);
  }
  return list.length;
}

/** on the CLONE: shader materials -> an unlit textured stand-in (or dropped without a texture); an object whose colour
 *  map is not an image (a render target) is dropped; other non-image maps are cleared on a material copy */
function exportable(root: THREE.Object3D) {
  const drop: THREE.Object3D[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if ((o as THREE.Points).isPoints || (o as THREE.Sprite).isSprite) { drop.push(o); return; }
    if (!m.isMesh) return;
    const list = Array.isArray(m.material) ? m.material : [m.material];
    const out = list.map((x: any) => {
      if (!x || (x.map && !imageOk(x.map))) return null;
      if (x.isShaderMaterial) {
        const map = Object.values(x.uniforms ?? {}).map((u: any) => u?.value).find((v: any) => v?.isTexture && imageOk(v)) as THREE.Texture | undefined;
        return map ? Object.assign(new THREE.MeshBasicMaterial({map, alphaTest: 0.5, side: THREE.DoubleSide}), {name: 'shader_stand_in'}) : null;
      }
      const bad = ['alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'bumpMap'].filter((k) => x[k] && !imageOk(x[k]));
      if (!bad.length) return x;
      const c = x.clone(); bad.forEach((k) => { c[k] = null; }); return c;
    });
    if (out.some((x: any) => !x)) { drop.push(o); return; }
    m.material = Array.isArray(m.material) ? out : out[0];
  });
  drop.forEach((o) => o.parent?.remove(o));
  return drop.map((o) => o.name || o.type);
}

export const SceneDump: React.FC<{tod: string; fid: number}> = ({tod, fid}) => {
  const {scene, camera, gl} = useThree();
  React.useEffect(() => {
    if (DONE.has(fid)) return;
    DONE.add(fid);
    const h = delayRender(`scene dump ${fid}`, {timeoutInMilliseconds: 120000});
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const cam = camera as THREE.PerspectiveCamera;
      cam.updateMatrixWorld(); scene.updateMatrixWorld(true);
      const lights: any[] = [];
      scene.traverse((o: any) => {
        if (!o.isLight || !o.visible) return;
        const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), t = o.target ? new THREE.Vector3().setFromMatrixPosition(o.target.matrixWorld) : null;
        lights.push({type: o.type, color: '#' + o.color.getHexString(), intensity: o.intensity, pos: p.toArray(), target: t?.toArray() ?? null,
          ground: o.groundColor ? '#' + o.groundColor.getHexString() : null, distance: o.distance ?? null, decay: o.decay ?? null, shadow: !!o.castShadow});
      });
      let world!: THREE.Object3D;
      withoutExtras(() => { world = scene.clone(true); });   // the clone keeps the hidden flags: the exporter skips them
      const fog = scene.fog as THREE.Fog | null, bg = scene.background as THREE.Color | null;
      const side = {fid, tod, camera: {pos: cam.position.toArray(), quat: cam.quaternion.toArray(), fov: cam.fov, aspect: cam.aspect, near: cam.near, far: cam.far},
        lights, background: bg?.isColor ? '#' + bg.getHexString() : null, fog: fog ? {color: '#' + fog.color.getHexString(), near: fog.near, far: fog.far} : null,
        gl: {toneMapping: gl.toneMapping, toneMappingExposure: gl.toneMappingExposure, outputColorSpace: gl.outputColorSpace},
        baked: bakeInstances(world), dropped: exportable(world)};
      new GLTFExporter().parse(world, (glb) => {
        Promise.all([post(`/f${fid}.json`, JSON.stringify(side)), post(`/f${fid}.glb`, new Blob([glb as ArrayBuffer]))])
          .then(() => continueRender(h), (e) => { throw new Error(`scene dump post failed: ${e}`); });
      }, (e) => { throw new Error(`scene dump export failed: ${e}`); }, {binary: true, onlyVisible: true, maxTextureSize: 2048});
    }));
  }, [fid]);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};
