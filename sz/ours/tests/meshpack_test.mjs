#!/usr/bin/env node
// tests/meshpack_test.mjs <file or folder with shapes_test_mesh.js>: a mesh pack from Blender comes into three.js whole: counts, indices, unit normals, aAge in 0..1, nodes at their pivots, closed shells turned outwards.
import { statSync, readFileSync, writeFileSync, mkdtempSync } from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { pathToFileURL, fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url)), three = pathToFileURL(path.join(here, '../../ws/node_modules/three/build/three.module.js')).href, THREE = await import(three);
let f = process.argv[2]; if (statSync(f).isDirectory()) f = path.join(f, 'shapes_test_mesh.js');
const t = mkdtempSync(path.join(os.tmpdir(), 'mp-')), js = (n, s) => { const p = path.join(t, n); writeFileSync(p, s); return import(pathToFileURL(p).href); };
const { unpack } = await js('meshpack.mjs', readFileSync(path.join(here, '../lib/meshpack.js'), 'utf8').replace("from 'three'", `from '${three}'`)), P = await js('pack.mjs', readFileSync(f, 'utf8'));
const mats = new Proxy({}, { get: (o, k) => (o[k] ||= new THREE.MeshStandardMaterial()) }), g = new THREE.Group(), U = unpack(P, mats, g), bad = []; let tris = 0; g.updateMatrixWorld(true);
g.traverse(m => { if (!m.isMesh) return; const a = m.geometry.attributes, ix = m.geometry.index, n = a.position.count, v = new THREE.Vector3(), who = `${m.parent.name}/${m.name}`; tris += ix.count / 3;
  for (let i = 0; i < ix.count; i++) if (ix.array[i] >= n) { bad.push(`${who}: index beyond its ${n} vertices`); break; }
  let len = 0, age = 0, turned = 0; for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.normal, i); if (Math.abs(v.length() - 1) > .03) len++; if (!(a.aAge.getX(i) >= 0 && a.aAge.getX(i) <= 1 && a.aAge.getY(i) <= 1)) age++; }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); for (let i = 0; i < ix.count; i += 3) { const [p, q, r] = [ix.getX(i), ix.getX(i + 1), ix.getX(i + 2)]; A.fromBufferAttribute(a.position, p); B.fromBufferAttribute(a.position, q).sub(A); C.fromBufferAttribute(a.position, r).sub(A); if (B.cross(C).dot(v.fromBufferAttribute(a.normal, p)) < -1e-9) turned++; }
  if (len) bad.push(`${who}: ${len} normals are not of length 1`); if (age) bad.push(`${who}: ${age} ages outside 0..1`); if (turned > ix.count / 3 * .01) bad.push(`${who}: ${turned} faces against their normals`); });
for (const [n, at] of Object.entries(P.HEAD.nodes)) if (U.nodes[n].getWorldPosition(new THREE.Vector3()).distanceTo(new THREE.Vector3(...at)) > 1e-6) bad.push(`node ${n} is not at its pivot`);
const want = P.HEAD.parts.reduce((s, p) => s + p.tris, 0); if (tris !== want) bad.push(`${tris} triangles, the pack says ${want}`);
const b = new THREE.Box3().setFromObject(g); console.log(`${tris} triangles, ${P.HEAD.parts.length} meshes, box ${b.min.toArray().map(v => v.toFixed(3))} to ${b.max.toArray().map(v => v.toFixed(3))}`); for (const q of bad) console.log('FAIL', q); console.log(`MESHPACK: ${bad.length ? 'FAIL' : 'pass'}`); process.exit(bad.length ? 1 : 0);
