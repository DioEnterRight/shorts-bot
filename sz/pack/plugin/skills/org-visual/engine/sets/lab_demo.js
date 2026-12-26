// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/lab_demo.js: asset sheet of sets/lab.js (1940s field laboratory). State 'lab' (interior, ctx.setState('lab', true)), shadow map fitted to the hut.
// Views (one per second): t 0-1 wideBoth (the whole lab from the open side), 1-2 wide (bench, window, rail), 2-3 bench (detail of the bench top), 3-4 right (oblique: shelves, crates),
//   4-5 macro (hook 3 and the magnifier), 5-6 hooks, 6-7 left. ?view=<name> pins one camera; ?p=1 adds grey placeholder cards at the two worker marks and dark ovals on the hooks (scale check only); ?theme=bats = the story preset (before/after renders).
// Run: node tools/render.mjs engine/index.html --q "m=sets/lab_demo&s=1&sm=4096&nocap=1" --stills "0.5,1.5,2.5,3.5" --dir qc/lab/try
import * as THREE from 'three';
import { build } from './lab.js';

export async function demo(ctx) {
  const Q = ctx.Q, lab = await build(ctx, { theme: Q.get('theme') || undefined });
  ctx.setState(Q.get('st') || 'lab', true); lab.fitShadow(Q.get('fit') !== '0');
  const cards = [];
  if (Q.get('p') === '1') {
    for (const p of lab.spots.techs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.9), new THREE.MeshStandardMaterial({ color: '#9a9a9a', roughness: .9, side: THREE.DoubleSide })); m.position.set(p.x, .95, p.z); m.castShadow = true; ctx.scene.add(m); cards.push(m); }
    for (const h of lab.spots.hooks) { const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 14, 10).scale(1, 1.5, .8), new THREE.MeshStandardMaterial({ color: '#2a211c', roughness: .9 })); b.position.set(h.x, h.y - .085, h.z); b.castShadow = true; ctx.scene.add(b); }
  }
  const names = ['wideBoth', 'wide', 'bench', 'right', 'macro', 'hooks', 'left'], pin = Q.get('view');
  return { dur: names.length, update(t) {
    lab.update(t); const c = lab.cams[pin && lab.cams[pin] ? pin : names[Math.min(names.length - 1, Math.floor(t + 1e-6))]];
    ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); for (const m of cards) ctx.faceCamera(m);
  } };
}
