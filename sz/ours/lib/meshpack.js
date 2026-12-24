// lib/meshpack.js: puts a mesh pack made in Blender (sz/ours/blender/shapes.py write) into the engine as named parts.
// A part built inside `with part(name=…)` keeps that name as its mesh name (the checks count named things); a node made with parent=… rides on that node.
//   import { HEAD, TEX, DATA } from './cash_register_mesh.js';
//   const P = unpack({ HEAD, DATA }, { brass: mat, … }, group)  → { nodes: { '<node>': THREE.Group at its pivot }, body: the group itself, mesh(node, mat) or mesh(name) }
// Every node is a group of its own whose origin is its pivot (opencheck 'part', 'pivot'); what has no node goes straight into the group. Vertices carry `aAge` =
// [ao, edge] (0..1): lib/aged.js puts grime where ao is low and wear where edge is high. A material the caller does not give is an error: nothing is drawn grey by accident.
import * as THREE from 'three';
const cache = new Map();
const bytes = b64 => { if (!cache.has(b64)) { const s = atob(b64), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); cache.set(b64, u.buffer); } return cache.get(b64); };
const SIZE = 28;   // one vertex: 3 floats place, 2 floats uv, 4 signed bytes normal, 4 bytes age

export function unpack({ HEAD, DATA }, mats, group, { names = {} } = {}) {
  const buf = bytes(DATA), nodes = {}, meshes = {};
  for (const [n, at] of Object.entries(HEAD.nodes)) { if (!n) { nodes[n] = group; continue; } const g = new THREE.Group(); g.name = n; g.position.set(...at); nodes[n] = g; }
  for (const n in HEAD.nodes) if (n) { const up = (HEAD.parent || {})[n]; if (up) nodes[n].position.sub(new THREE.Vector3(...HEAD.nodes[up])); nodes[up || ''].add(nodes[n]); }   // a node may ride on another one
  for (const p of HEAD.parts) {
    const mat = mats[p.mat]; if (!mat) throw new Error(`meshpack: no material '${p.mat}'`);
    const ib = new THREE.InterleavedBuffer(new Float32Array(buf, p.at, p.verts * SIZE / 4), SIZE / 4), raw = new Int8Array(buf, p.at, p.verts * SIZE), age = new Uint8Array(buf, p.at, p.verts * SIZE);
    // plain (not interleaved) arrays: merge, BVH and the checks read them directly
    const pos = new Float32Array(p.verts * 3), uv = new Float32Array(p.verts * 2), nor = new Float32Array(p.verts * 3), ag = new Float32Array(p.verts * 2);
    for (let i = 0; i < p.verts; i++) { const f = i * 7, b = i * SIZE; for (let k = 0; k < 3; k++) { pos[i * 3 + k] = ib.array[f + k]; nor[i * 3 + k] = raw[b + 20 + k] / 127; } uv[i * 2] = ib.array[f + 3]; uv[i * 2 + 1] = ib.array[f + 4]; ag[i * 2] = age[b + 24] / 255; ag[i * 2 + 1] = age[b + 25] / 255; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aAge', new THREE.BufferAttribute(ag, 2));
    const end = p.at + p.verts * SIZE; g.setIndex(new THREE.BufferAttribute(p.ix === 2 ? new Uint16Array(buf.slice(end, end + p.tris * 6)) : new Uint32Array(buf.slice(end, end + p.tris * 12)), 1));
    const m = new THREE.Mesh(g, mat); m.name = p.name || (p.node ? '' : names[p.mat] || `${group.name} ${p.mat}`); m.castShadow = !mat.transparent; m.receiveShadow = true; if (mat.transparent) m.renderOrder = 2; nodes[p.node].add(m); meshes[p.name || `${p.node}|${p.mat}`] = m;
  }
  return { nodes, body: group, mesh: (node, mat) => meshes[mat === undefined ? node : `${node}|${mat}`] };
}
// a texture from a data: address inside the pack (TEX), ready when the promise is
export const picture = (url, { srgb = false, repeat = false } = {}) => new Promise((ok, bad) => new THREE.TextureLoader().load(url, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; ok(t); }, undefined, () => bad(new Error('meshpack: a picture did not load'))));
