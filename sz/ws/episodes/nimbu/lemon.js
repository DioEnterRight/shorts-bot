// lemon.js (nimbu): a big yellow lemon with a painted red dot. Origin = its middle; the long axis is x, the dot looks to +y. The whole fruit is the 'handle' (a hand closes round it).
import * as THREE from 'three';
export function build(ctx, { r = .045 } = {}) {
  const g = new THREE.Group(); g.name = 'lemon'; g.userData.szGrip = 'handle';
  const prof = []; for (let i = 0; i <= 40; i++) { const u = i / 40, x = -1.42 + 2.84 * u, b = Math.sqrt(Math.max(0, 1 - (x / 1.22) ** 2)), nip = .20 * Math.exp(-(((Math.abs(x) - 1.26) / .13) ** 2)); prof.push(new THREE.Vector2(Math.max(i === 0 || i === 40 ? 0 : .012, Math.max(b, nip)) * r, x * r)); }
  const geo = new THREE.LatheGeometry(prof, 48), P = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); const n = Math.sin(v.x * 900 + v.y * 310) * Math.sin(v.z * 860 - v.y * 420); const k = 1 + .010 * n; P.setXYZ(i, v.x * k, v.y, v.z * k); } geo.rotateZ(Math.PI / 2); geo.computeVertexNormals();
  const skin = new THREE.MeshPhysicalMaterial({ color: '#ffe63a', roughness: .42, clearcoat: .35, clearcoatRoughness: .35, emissive: '#b8a400', emissiveIntensity: .55 }), body = new THREE.Mesh(geo, skin); body.name = 'handle';
  // the dot lies on the skin: a cap of the same round, a hair larger
  const dg = new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, .42); dg.scale(r * 1.225 * 1.012, r * 1.018, r * 1.018); const dot = new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: '#d8141c', roughness: .5, emissive: '#7a0008', emissiveIntensity: .5 })); dot.name = 'red dot';
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(.10 * r, .14 * r, .10 * r, 10).rotateZ(Math.PI / 2).translate(-1.40 * r, 0, 0), new THREE.MeshStandardMaterial({ color: '#6d7a2c', roughness: .9 })); stem.name = 'stem';
  for (const m of [body, dot, stem]) { m.castShadow = true; m.receiveShadow = true; g.add(m); } ctx?.scene?.add(g); return g;
}
