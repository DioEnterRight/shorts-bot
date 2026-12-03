// Blender look test (tools/blender_look.py): with REMOTION_SCENE_DUMP=1 a still exports the lit 3D scene of its frame as
// binary glTF + a JSON sidecar (camera, lights, sky, fog), POSTed to REMOTION_SCENE_DUMP_URL (a local receiver, the
// browser console truncates long lines). Off in every real render.
import React from 'react';
import {useThree} from '@react-three/fiber';
import {delayRender, continueRender} from 'remotion';
import * as THREE from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ENV = typeof process !== 'undefined' ? process.env : ({} as Record<string, string | undefined>);
export const SCENE_DUMP = ENV?.REMOTION_SCENE_DUMP === '1';
const URL_ = ENV?.REMOTION_SCENE_DUMP_URL ?? 'http://127.0.0.1:8765';
const post = (path: string, body: BodyInit) => fetch(URL_ + path, {method: 'POST', mode: 'no-cors', body});

const imageOk = (t: THREE.Texture | null | undefined) => {
  const im = t?.image as any;
  return !!im && !(t as any).isRenderTargetTexture && (im instanceof HTMLCanvasElement || im instanceof HTMLImageElement ||
    (typeof ImageBitmap !== 'undefined' && im instanceof ImageBitmap) || (im.data && im.width && im.height));
};

/** an InstancedMesh with per-instance colours -> one merged Mesh with those colours as vertex colours (glTF's
 *  instancing extension carries transforms only, so the colours would be lost) */
function bakeInstances(scene: THREE.Scene) {
  const list: THREE.InstancedMesh[] = [];
  scene.traverse((o) => { if ((o as THREE.InstancedMesh).isInstancedMesh && (o as THREE.InstancedMesh).instanceColor) list.push(o as THREE.InstancedMesh); });
  for (const im of list) {
    const parts: THREE.BufferGeometry[] = [], mat = new THREE.Matrix4(), col = new THREE.Color();
    const base = im.geometry.index ? im.geometry.toNonIndexed() : im.geometry.clone();
    for (const k of Object.keys(base.attributes)) if (!['position', 'normal', 'uv'].includes(k)) base.deleteAttribute(k);
    for (let i = 0; i < im.count; i++) {
      im.getMatrixAt(i, mat); im.getColorAt(i, col);
      const g = base.clone().applyMatrix4(mat), n = g.attributes.position.count, c = new Float32Array(n * 3);
      for (let j = 0; j < n; j++) c.set([col.r, col.g, col.b], j * 3);
      g.setAttribute('color', new THREE.BufferAttribute(c, 3)); parts.push(g);
    }
    if (!parts.length) continue;
    const merged = mergeGeometries(parts);
    const m = (Array.isArray(im.material) ? im.material[0] : im.material).clone() as THREE.MeshStandardMaterial;
    m.vertexColors = true;
    const mesh = new THREE.Mesh(merged, m);
    mesh.name = im.name || 'instances'; mesh.matrix.copy(im.matrix); mesh.matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    im.parent?.add(mesh); im.parent?.remove(im);
  }
  return list.length;
}

/** shader materials (card faces) -> an unlit textured stand-in; an object whose colour map is not an image (a render
 *  target: ContactShadows) is dropped whole, other non-image maps are cleared. -> names of the dropped objects */
function exportable(scene: THREE.Scene) {
  const drop: THREE.Object3D[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh && !(o as THREE.Points).isPoints) return;
    const list = Array.isArray(m.material) ? m.material : [m.material];
    const out = list.map((x: any) => {
      if (!x) return x;
      if (x.map && !imageOk(x.map)) return null;
      if (x.isShaderMaterial) {
        const map = Object.values(x.uniforms ?? {}).map((u: any) => u?.value).find((v: any) => v?.isTexture && imageOk(v)) as THREE.Texture | undefined;
        if (!map) return null;
        const b = new THREE.MeshBasicMaterial({map, alphaTest: 0.5, side: THREE.DoubleSide});
        b.name = 'card_face'; return b;
      }
      for (const k of ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'bumpMap'])
        if (x[k] && !imageOk(x[k])) x[k] = null;
      return x;
    });
    if (out.some((x: any) => !x)) { drop.push(o); return; }
    m.material = Array.isArray(m.material) ? out : out[0];
  });
  drop.forEach((o) => o.parent?.remove(o));
  return drop.map((o) => `${o.name || o.type}`);
}

export const SceneDump: React.FC<{tod: string}> = ({tod}) => {
  const {scene, camera, gl} = useThree();
  React.useEffect(() => {
    const h = delayRender('scene dump');
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const cam = camera as THREE.PerspectiveCamera;
      cam.updateMatrixWorld();
      const lights: any[] = [];
      scene.traverse((o: any) => {
        if (!o.isLight) return;
        o.updateMatrixWorld();
        const p = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), t = o.target ? new THREE.Vector3().setFromMatrixPosition(o.target.matrixWorld) : null;
        lights.push({type: o.type, color: '#' + o.color.getHexString(), intensity: o.intensity, pos: p.toArray(), target: t?.toArray() ?? null,
          ground: o.groundColor ? '#' + o.groundColor.getHexString() : null, distance: o.distance ?? null, decay: o.decay ?? null, shadow: !!o.castShadow});
      });
      const fog = scene.fog as THREE.Fog | null, bg = scene.background as THREE.Color | null;
      const side = {tod, camera: {pos: cam.position.toArray(), quat: cam.quaternion.toArray(), fov: cam.fov, aspect: cam.aspect, near: cam.near, far: cam.far},
        lights, background: bg?.isColor ? '#' + bg.getHexString() : null, fog: fog ? {color: '#' + fog.color.getHexString(), near: fog.near, far: fog.far} : null,
        gl: {toneMapping: gl.toneMapping, toneMappingExposure: gl.toneMappingExposure, outputColorSpace: gl.outputColorSpace},
        baked: bakeInstances(scene), dropped: exportable(scene)};
      new GLTFExporter().parse(scene, (glb) => {
        Promise.all([post('/scene.json', JSON.stringify(side)), post('/scene.glb', new Blob([glb as ArrayBuffer]))])
          .then(() => continueRender(h), (e) => { throw new Error(`scene dump post failed: ${e}`); });
      }, (e) => { throw new Error(`scene dump export failed: ${e}`); }, {binary: true, onlyVisible: true, maxTextureSize: 2048});
    }));
  }, []);   // eslint-disable-line react-hooks/exhaustive-deps
  return null;
};
