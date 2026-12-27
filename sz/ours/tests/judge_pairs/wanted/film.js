// WANTED PAIRS (a test, not a Short): one kitchen, five scenes of 3 s that look broken. 0 ghost (blended afterwards with scene 4), 1 a crate in the air, 2 an x-ray of a closed chest, 3 a crate broken in two, 4 the empty kitchen.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import { CAST } from './cast/costumes.js';
import * as XR from './kit/xray.js';
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: .8, ...o });
const box = (w, h, d, c, name) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), mat(c)); m.name = name; m.castShadow = m.receiveShadow = true; return m; };
export async function build(ctx) {
  ctx.setRange(.1, 400);
  const K = await import('./sets/kitchen.js'), kit = await K.build(ctx); kit.state();
  const at = (x, y, z) => kit.at(x, y, z), yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), cam = at(-2.6, 1.25, .1);
  const a = R6.make(ctx, CAST.hero), b = R6.make(ctx, CAST.fireman), pA = at(1.2, 0, -.6), pB = at(1.2, 0, .55);
  const air = box(.45, .45, .45, '#8a5a32', 'crate'), chest = box(.7, .55, 1.0, '#6a4a2c', 'chest'), h1 = box(.45, .4, .22, '#8a5a32', 'half 1'), h2 = box(.45, .4, .22, '#8a5a32', 'half 2');
  air.position.copy(at(1.0, 1.0, -.25)); chest.position.copy(at(.6, 0, -.35)); h1.position.copy(at(.6, 0, -.62)); h2.position.copy(at(.6, .02, -.2)); h1.rotation.x = -.25; h2.rotation.x = .3;
  for (const m of [air, chest, h1, h2]) ctx.scene.add(m);
  const chips = [...Array(9)].map((_, i) => { const m = box(.05 + .03 * (i % 3), .02, .12, '#a9753f', 'chip'); m.position.copy(at(.35 + .06 * (i % 4), 0, -.75 + i * .09)); m.rotation.y = i; ctx.scene.add(m); return m; });
  const x = XR.build(ctx); ctx.scene.updateMatrixWorld(true); x.shell(chest);
  const c0 = chest.getWorldPosition(new THREE.Vector3());
  for (const [dz, r] of [[-.28, .13], [0, .15], [.28, .13]]) { const g = new THREE.SphereGeometry(r, 20, 14); const p = at(.6, .24, -.35 + dz); x.solid(g, { pos: p.toArray() }); }
  const c = cam.toArray(), l = at(1.2, .7, .05).toArray();
  return { dur: L.DUR, camAt: () => [...c, ...l, 52], cuts: [3, 6, 9, 12].map(t => ({ t, why: 'years later' })), noDof: [], staging: { establish: 0 },
    update(ts, t) { place(ctx, [...c, ...l, 52]); ctx.setFocus && ctx.setFocus(4, { max: 0 }); const s = Math.min(4, Math.floor(t / 3)), u = t - s * 3;
      a.draw(R6.stand(a.G, (s === 0 ? pA : at(1.2, -60, -.6)).toArray(), yawTo(pA, cam), t, { seed: 1 }), { t }); b.draw(R6.stand(b.G, pB.toArray(), yawTo(pB, s === 0 ? pA : at(.6, 0, -.35)), t, { seed: 2 }), { t });
      a.G.visible = s === 0; air.visible = s === 1; air.position.copy(at(1.0, 1.0 + .06 * Math.sin(u * 2.4), -.25)); air.rotation.set(.12, u * .5, .08); chest.visible = s === 2; h1.visible = h2.visible = s === 3; chips.forEach(m => m.visible = s === 3);
      x.set({ x: c0.x, hw: 2, k: s === 2 ? ss(seg(u, .3, .9)) : 0, gate: 0 }); } };
}
