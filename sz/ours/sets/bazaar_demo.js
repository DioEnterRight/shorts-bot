// sets/bazaar_demo.js (Cons & Coins): views and proofs of sets/bazaar.js.   ?m=sets/bazaar_demo, t = view number
// Views (t): 0 street from above · 1 street at eye height · 2 cart side · 3 pavement to the shop · 4 inside, to the window · 5 inside, looking out · 6 shop sign close · 7 roofs and tower
//   10…21 = the camera on point 0…11 of the flight, looking along it (inside: to the window)
// ?parts=1: every model of the set alone (PARTS), 24 on a picture, t = page 0…4; each one is scaled to its field here, the text gives its name and real width × height × depth
// ?sky=evening (default, sky preset city_evening) | day (city_day) · ?lamps= ?windows= 0…1 (default evening 1 / 1, day .35 / 0) · ?origin=x,y,z moves the set (proof that nothing depends on the world origin)
// ?hemi=0 takes away the demo's weak sky fill
// window.BZ.prove() → { straight, curve, ok }: the smallest distance from the flight to any triangle of the set (needs node_modules/three-mesh-bvh). Every 5 cm on the straight lines and on the
//   centripetal Catmull-Rom curve through the points; instances are tested one by one; the sway of cloth and leaves (at most .11 m) and of the strings across the road (.24 m) is taken off the distance.
import * as THREE from 'three';
import { build, PARTS } from './bazaar.js';

const VIEWS = [
  { c: [-31, 15.5, -.6, -4, 2.2, .3, 58], sh: [-8, 0, 34] }, { c: [-9.5, 1.65, .5, 12, 2.9, .1, 60], sh: [8, 0, 28] }, { c: [-1.0, 1.55, .1, 5.0, 1.75, -3.0, 58], sh: [6, 0, 24] },
  { c: [3.4, 1.7, 1.0, 8.6, 2.1, 6.6, 62], sh: [8, 4, 20] }, { c: [8.3, 2.0, 6.5, 8.3, 1.95, 10.4, 66], sh: [8, 6, 16] }, { c: [9.0, 1.95, 9.5, 6.9, 1.75, 3.0, 66], sh: [6, 2, 20] },
  { c: [6.6, 1.9, 1.9, 8.6, 3.55, 6, 52], sh: [8, 4, 16] }, { c: [12, 9.5, 1.5, 42, 7.0, -1, 50], sh: [30, 0, 36] }];

async function parts(ctx) {
  const SK = await import('../world/skies.js'), sky = await SK.build(ctx, { preset: 'city_day' }), st = sky.stateOf('city_day'); sky.bake('city_day'); ctx.setState(st, false, true); sky.set('city_day'); ctx.sun.position.set(-20, 34, 60); ctx.sun.target.position.set(0, 0, 0); ctx.scene.add(new THREE.HemisphereLight('#dfe6ff', '#a08a70', 1.2));
  const names = Object.keys(PARTS), C = 4, R = 6, W = 3, H = 3.5, pages = [];
  for (let p = 0; p * C * R < names.length; p++) { const G = new THREE.Group(); G.visible = false; ctx.scene.add(G); pages.push(G); names.slice(p * C * R, (p + 1) * C * R).forEach((n, i) => { const g = PARTS[n](ctx), s = g.userData.size, k = Math.min(2.5 / s[0], 2.55 / s[1], 3.4 / s[2]), x = (i % C - 1.5) * W, y = (2.5 - Math.floor(i / C)) * H - 1.25, h = new THREE.Group(); h.add(g); h.scale.setScalar(k); h.position.set(x, y, 0); h.rotation.set(.16, -.42, 0); G.add(h);
    const c = document.createElement('canvas'); c.width = 512; c.height = 96; const q = c.getContext('2d'); q.fillStyle = '#e9e2d4'; q.fillRect(0, 0, 512, 96); q.fillStyle = '#2a2430'; q.textAlign = 'center'; q.font = '800 40px BazaarDeva'; q.fillText(n, 256, 40); q.font = '800 28px BazaarDeva'; q.fillStyle = '#7a6a60'; q.fillText(s.map(a => a.toFixed(2)).join(' × ') + ' m', 256, 80); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const l = new THREE.Mesh(new THREE.PlaneGeometry(2.8, .525), ctx.screenMaterial(t)); l.position.set(x, y - .42, 1.2); G.add(l); }); }
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: '#b9ad9c', roughness: 1 })); wall.position.z = -2.4; ctx.scene.add(wall); window.BZ = { stats: () => ({ parts: names.length, pages: pages.length }) };
  return { dur: pages.length, update(t) { const i = Math.min(pages.length - 1, Math.floor(t + 1e-6)); pages.forEach((g, k) => { g.visible = k === i; }); ctx.sun.position.set(-20, 34, 60); ctx.sun.updateMatrixWorld(); ctx.post.P.fogDen = 0; ctx.setCam([0, -.1, 62], [0, -.1, 0], 20.4); ctx.setFocus(60, { max: 0 }); } };
}

export async function demo(ctx) {
  if (ctx.Q.get('parts') === '1') return parts(ctx);
  const Q = ctx.Q, day = Q.get('sky') === 'day', o = Q.has('origin') ? Q.get('origin').split(',').map(Number) : [0, 0, 0];
  const SK = await import('../world/skies.js'), name = day ? 'city_day' : 'city_evening', sky = await SK.build(ctx, { preset: name }), st = sky.stateOf(name); sky.bake(name); ctx.setState(st, false, true); sky.set(name); if (!day && sky.U?.hor) { sky.U.zen.value.set('#3b3a9c'); sky.U.hor.value.set('#d3a3d4'); sky.U.sunCol.value.setRGB(.34, .17, .24); }      // the evening sky's colours as they are meant: pink to violet, not red (lib/look.js town_violet)
  const h = day ? ['#ffe9cc', '#b89a78', 1.5] : ['#a9b6ff', '#c9a08c', 1.3]; if (Q.get('hemi') !== '0') ctx.scene.add(new THREE.HemisphereLight(...h));   // weak fill, as the town sets of the pack have it
  const B = await build(ctx, { origin: o }), lamps = Q.has('lamps') ? +Q.get('lamps') : day ? .35 : 1, windows = Q.has('windows') ? +Q.get('windows') : day ? 0 : 1;
  const F = B.flight, W = p => [p[0] + o[0], p[1] + o[1], p[2] + o[2]];
  window.BZ = { B, stats: B.stats, prove: () => prove(B) };
  return { dur: 22, update(t) { const i = Math.floor(t + 1e-6); B.set({ t: 3.2, lamps, windows });
    if (i >= 10) { const k = Math.min(F.length - 1, i - 10), p = F[k], q = k < F.length - 2 ? F[k + 1] : [B.anchors.window[0], p[1] - .05, B.anchors.window[2]]; ctx.setShadow({ cx: p[0] + 6, cz: o[2] + 2, half: 32, dist: 110 }); ctx.setCam(p, q, 62); }
    else { const v = VIEWS[Math.min(i, VIEWS.length - 1)]; ctx.setShadow({ cx: v.sh[0] + o[0], cz: v.sh[1] + o[2], half: v.sh[2], dist: 110 }); ctx.setCam(W(v.c.slice(0, 3)), W(v.c.slice(3, 6)), v.c[6]); }
    ctx.setFocus(8, { max: 0 }); } };
}

export async function prove(B) {
  const { MeshBVH } = await import('/node_modules/three-mesh-bvh/build/index.module.js'), L = []; B.group.updateMatrixWorld(true);
  const m = new THREE.Matrix4(), s = new THREE.Vector3();
  B.group.traverse(q => { if (!q.isMesh || !q.visible) return; const g = q.geometry.clone(); for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k); g.computeBoundingSphere(); const bvh = new MeshBVH(g), sway = /flag|rope|bulbS/.test(q.name) ? .24 : /cloth|leaf/.test(q.name) ? .11 : 0;
    for (let i = 0, n = q.isInstancedMesh ? q.count : 1; i < n; i++) { const w = q.matrixWorld.clone(); if (q.isInstancedMesh) { q.getMatrixAt(i, m); w.multiply(m); } s.setFromMatrixScale(w); L.push({ bvh, inv: w.clone().invert(), w, name: q.name, sway, c: g.boundingSphere.center.clone().applyMatrix4(w), r: g.boundingSphere.radius * Math.max(s.x, s.y, s.z) }); } });
  const P = B.flight.map(p => new THREE.Vector3(...p)), a = new THREE.Vector3(), hit = {};
  const dist = p => { let d = 9, who = ''; for (const o of L) { if (o.c.distanceTo(p) - o.r > d) continue; a.copy(p).applyMatrix4(o.inv); const h = o.bvh.closestPointToPoint(a, hit); if (!h) continue; const e = h.point.clone().applyMatrix4(o.w).distanceTo(p) - o.sway; if (e < d) { d = e; who = o.name; } } return [d, who]; };
  const run = pts => { let best = { d: 9 }; for (const p of pts) { const [d, who] = dist(p); if (d < best.d) best = { d: +d.toFixed(3), who, at: p.toArray().map(x => +x.toFixed(2)) }; } return { ...best, samples: pts.length }; };
  const A = [], C = []; for (let i = 0; i < P.length - 1; i++) { const n = Math.ceil(P[i].distanceTo(P[i + 1]) / .05); for (let k = 0; k <= n; k++) A.push(P[i].clone().lerp(P[i + 1], k / n)); }
  const cv = new THREE.CatmullRomCurve3(P, false, 'centripetal'), n = Math.ceil(cv.getLength() / .05); for (let k = 0; k <= n; k++) C.push(cv.getPointAt(k / n));
  const straight = run(A), curve = run(C); return { straight, curve, clear: B.clear, ok: straight.d >= B.clear && curve.d >= B.clear, tested: L.length };
}
