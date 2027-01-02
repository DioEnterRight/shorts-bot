// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/depot.js: depot life, the layer that makes the depot set feel lived-in: station platform, goods, signal, telegraph line and parked boxcars.
// It is built on top of sets/yard.js (ground, tracks, hill) and the buildings of sets/depot_kit.js; sets/depot_demo.js shows the full assembly (pattern for a film).
// Everything is placed by the WORLD, not by one camera: parallel or perpendicular to the track (X axis); nothing stands on a track or in the path of the main camera move.
//   station: a low plank platform by track 2 in front of the freight office (the office faces the track), station name board, crates, barrels, milk cans, hand cart, bench, lamps
//   dock on the camera side: crates and barrels along its back edge (the front edge stays free for a camera that travels between the dock and the locomotive)
//   track 2: two parked boxcars, one of them halfway inside the engine shed
//   surroundings: signal by the shed, switch stand, stack of sleepers, coal heap, telegraph poles with wires along the far side
// API: build(ctx, { K = the sets/depot_kit.js module, CM = the props/car.js module }) → { group, parked, spots }
//   K supplies barrel, handCart and lampPost (null = those props are left out); CM supplies the parked boxcars (null = no cars). parked = the boxcar modules ({ group, dims, set }).
//   spots = marks for figures, Vector3 in world space: { porter, stoker, switchman, bench }.
//   OFFICE = { x, z } where the film puts the freight office; PLAT = { x, L, W, H, z } station platform (centre x, length, width, height, centre z).
//   demo(ctx) → { dur, update(t) }: ?m=sets/depot = the platform with its props in the studio.
// Units: metres, Y up, ground y = 0; tracks along X at z = L.TRACK_Z (track 1 = TRACK_Z[0], track 2 = TRACK_Z[1]), rail head y = L.RAIL_TOP. Deterministic (seeded rng).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import { dock } from './dock.js';
const { G, rng } = M, V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export const OFFICE = { x: -9.5, z: -13.6 }, PLAT = { x: -9.5, L: 17, W: 3.0, H: .55, z: L.TRACK_Z[1] - 2.55 - 1.5 };   // platform: centre, size; its front edge is 2.55 m from the centre line of track 2

export async function build(ctx, { K = null, CM = null } = {}) {
  const g = new THREE.Group(); g.name = 'depot'; ctx.scene.add(g); const R = rng(1885), TZ = L.TRACK_Z;
  const put = (o, x, y, z, yaw = 0, s = 1) => { if (!o) return null; o.position.set(x, y, z); o.rotation.y = yaw; if (s !== 1) o.scale.setScalar(s); g.add(o); return o; };
  const kit = (fn, arg) => { try { return K?.[fn]?.(ctx, arg) || null; } catch (e) { console.warn('depot.' + fn + ': ' + e.message); return null; } };
  const sh = m => { m.castShadow = true; m.receiveShadow = true; return m; };
  const woodA = M.wood({ col: '#9a7a52', boards: 4, tile: .9, worn: .45, seed: 3 }), woodB = M.wood({ col: '#7c6247', boards: 3, tile: .8, worn: .6, seed: 8 }), iron = M.iron(.55), tim = M.wood({ col: '#5d4634', boards: 1, tile: 1.4, worn: .55, seed: 5 });
  // crate: plank walls, two battens; stack = several crates on top of each other
  const crate = (w, h, d, mat = woodA) => { const o = new THREE.Group(); o.add(sh(G.mesh(G.boxUV(G.rbox(w, h, d, .012)), mat, 0, h / 2, 0))); for (const s of [-1, 1]) o.add(sh(G.mesh(G.rbox(w + .03, .07, .035, .008), woodB, 0, h / 2 + s * h * .3, d / 2 + .012)), sh(G.mesh(G.rbox(w + .03, .07, .035, .008), woodB, 0, h / 2 + s * h * .3, -d / 2 - .012))); return o; };
  const stack = (x, y, z, n, seed) => { const r = rng(seed); let yy = y; for (let i = 0; i < n; i++) { const w = .7 + r() * .35, h = .5 + r() * .25, d = .6 + r() * .3; put(crate(w, h, d, r() < .5 ? woodA : woodB), x + (r() - .5) * .12, yy, z + (r() - .5) * .1, (r() - .5) * .5); yy += h; } };
  const can = (x, y, z) => { const o = new THREE.Group(), m = M.steel(.42); o.add(sh(G.mesh(new THREE.LatheGeometry([[0, 0], [.15, 0], [.16, .02], [.16, .40], [.10, .50], [.085, .56], [.10, .58], [.10, .60], [0, .60]].map(p => new THREE.Vector2(p[0], p[1])), 18), m, 0, 0, 0))); put(o, x, y, z); };

  // ── station: platform by track 2 ──
  put(dock(ctx, { L: PLAT.L, W: PLAT.W, H: PLAT.H, seed: 21 }), PLAT.x, 0, PLAT.z);
  const py = PLAT.H + .02, zb = PLAT.z - PLAT.W / 2 + .55, zf = PLAT.z + PLAT.W / 2 - .5;
  stack(PLAT.x - 6.9, py, zb, 2, 3); stack(PLAT.x - 5.8, py, zb + .15, 1, 5); stack(PLAT.x - 6.6, py, zb + 1.0, 1, 9);
  for (const [dx, dz] of [[-4.2, .1], [-3.5, .35], [5.6, .2]]) put(kit('barrel'), PLAT.x + dx, py, zb + dz, R() * 6);
  for (const [dx, dz] of [[6.5, .1], [6.9, .42], [6.45, .58], [7.25, .12]]) can(PLAT.x + dx, py, zb + dz);
  put(kit('handCart'), PLAT.x - 4.4, py, zf - .35, Math.PI / 2 + .1);
  { const b = new THREE.Group(); b.add(sh(G.mesh(G.rbox(1.7, .06, .42, .012), woodA, 0, .46, 0)), sh(G.mesh(G.rbox(1.7, .5, .05, .012), woodA, 0, .78, -.2))); for (const s of [-1, 1]) b.add(sh(G.mesh(G.rbox(.06, .46, .40, .01), iron, s * .75, .23, 0))); put(b, PLAT.x - 1.6, py, zb - .1); }   // bench
  for (const dx of [-8.0, 8.0]) put(kit('lampPost'), PLAT.x + dx, 0, PLAT.z - PLAT.W / 2 - .25, dx < 0 ? .0 : Math.PI);
  // station name board on two posts (readable from the main track side)
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const q = c.getContext('2d'); q.fillStyle = '#efe6cf'; q.fillRect(0, 0, 1024, 256); q.strokeStyle = '#3a2c20'; q.lineWidth = 14; q.strokeRect(14, 14, 996, 228);
    q.fillStyle = '#2c2119'; q.font = '700 132px Georgia, "Times New Roman", serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('SAND CREEK', 512, 134);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; const o = new THREE.Group();
    o.add(sh(G.mesh(G.rbox(3.3, .82, .06, .012), new THREE.MeshStandardMaterial({ map: tx, roughness: .8 }), 0, 2.65, .0)), sh(G.mesh(G.rbox(3.3, .82, .05, .012), woodB, 0, 2.65, -.035)));
    for (const s of [-1, 1]) o.add(sh(G.mesh(G.rbox(.12, 3.2, .12, .015), tim, s * 1.45, 1.6, -.07))); put(o, PLAT.x + 5.2, py - .02, zb - .15); }

  // ── dock on the camera side: goods along the back edge ──
  stack(3.4, 1.07, 6.0, 2, 14); stack(2.3, 1.07, 6.05, 1, 15); put(kit('barrel'), .9, 1.07, 6.05, 1.2); put(kit('barrel'), .25, 1.07, 5.9, 2.9);
  // stack of sleepers and rails by the track (foreground of the shot along the cars)
  { const tg = G.boxUV(G.rbox(2.6, .2, .235, .018)), o = new THREE.Group(); for (let l = 0; l < 4; l++) for (let i = 0; i < (l % 2 ? 4 : 5); i++) { const m = sh(G.mesh(tg, tim, (R() - .5) * .08, .1 + l * .205, 0)); if (l % 2) { m.rotation.y = Math.PI / 2; m.position.x = -1.0 + i * .66; } else m.position.z = -1.05 + i * .52; o.add(m); } put(o, -8.6, 0, 6.3, .12); }
  // coal heap by the bunker and a switch stand
  { const cg = new THREE.IcosahedronGeometry(1, 2), p = cg.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, Math.max(0, y) * .55); } cg.computeVertexNormals(); put(sh(G.mesh(cg, M.coal ? M.coal() : M.matte('#16161a', .6), 0, 0, 0)), 6.4, 0, L.TRACK_Z[1] - 6.2).scale.set(2.2, 1.6, 1.7); }
  { const o = new THREE.Group(); o.add(sh(G.mesh(new THREE.CylinderGeometry(.035, .05, 1.5, 8), iron, 0, .75, 0)), sh(G.mesh(G.rbox(.5, .32, .03, .01), M.paint('#b8322a'), 0, 1.5, 0)), sh(G.mesh(G.rbox(.5, .5, .12, .02), iron, 0, .06, 0))); put(o, 14.5, 0, TZ[0] + 2.0, .3); }
  // ── signal by the shed (mast, arm, ladder, lamp) ──
  { const o = new THREE.Group(), red = M.paint('#b8322a'), white = M.paint('#e9e4d6'); o.add(sh(G.mesh(new THREE.CylinderGeometry(.09, .13, 7.2, 10), M.wood({ col: '#e7e0cf', boards: 1, tile: 2, worn: .4, seed: 2 }), 0, 3.6, 0)), sh(G.mesh(G.rbox(1.7, .26, .04, .01), red, .78, 6.5, .1)), sh(G.mesh(G.rbox(.22, .27, .045, .01), white, 1.3, 6.5, .102)),
      sh(G.mesh(new THREE.CylinderGeometry(.16, .16, .05, 16).rotateX(Math.PI / 2), iron, -.02, 6.5, .1)), sh(G.mesh(G.rbox(.2, .26, .2, .03), iron, -.2, 6.05, .12)), sh(G.mesh(new THREE.ConeGeometry(.16, .22, 10), iron, 0, 7.31, 0)));
    for (let i = 0; i < 16; i++) o.add(sh(G.mesh(G.rbox(.3, .025, .025, .006), iron, 0, .5 + i * .38, -.2))); for (const s of [-1, 1]) o.add(sh(G.mesh(G.rbox(.025, 6.3, .025, .006), iron, s * .15, 3.35, -.2)));
    o.children[1].rotation.z = -.5; o.children[2].rotation.z = -.5; o.children[2].position.set(1.24, 6.26, .102); o.children[1].position.set(.74, 6.5 - .21, .1); put(o, -40.5, 0, TZ[0] + 2.75, 0); }
  // ── telegraph poles with wires along the far side of the depot ──
  { const pm = M.wood({ col: '#5a4636', boards: 1, tile: 2.5, worn: .5, seed: 4 }), xs = [-58, -36, -14, 8, 30, 52], z = -19.5, wm = new THREE.MeshStandardMaterial({ color: 0x1a1a1e, roughness: .6, metalness: .6 });
    xs.forEach((x, i) => { const o = new THREE.Group(); o.add(sh(G.mesh(new THREE.CylinderGeometry(.09, .13, 8.4, 9), pm, 0, 4.2, 0)), sh(G.mesh(G.rbox(.1, .1, 1.7, .012), pm, 0, 7.7, 0)), sh(G.mesh(G.rbox(.1, .1, 1.3, .012), pm, 0, 7.2, 0)));
      for (const [y, dz] of [[7.83, -.7], [7.83, .7], [7.33, -.5], [7.33, .5]]) o.add(G.mesh(new THREE.CylinderGeometry(.03, .04, .12, 8), M.glass ? M.matte('#7fb0a0', .25) : pm, 0, y, dz)); put(o, x, 0, z, (R() - .5) * .06);
      if (i) for (const [y, dz] of [[7.9, -.7], [7.9, .7], [7.4, -.5], [7.4, .5]]) { const x0 = xs[i - 1], n = 6; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n, sag = t => -.42 * 4 * t * (1 - t), w = G.mesh(new THREE.CylinderGeometry(.008, .008, 1, 4).rotateZ(Math.PI / 2), wm, 0, 0, 0), xa = x0 + (x - x0) * a, xb = x0 + (x - x0) * b, ya = y + sag(a), yb = y + sag(b);
            w.position.set((xa + xb) / 2, (ya + yb) / 2, z + dz); w.scale.x = Math.hypot(xb - xa, yb - ya); w.rotation.z = Math.atan2(yb - ya, xb - xa); g.add(w); } } }); }
  // ── track 2: two parked boxcars, the rear one enters the shed ──
  const parked = []; if (CM) for (const [i, x] of [[0, -35.2], [1, -45.3]]) { try { const c = await CM.build(ctx, { seed: 21 + i * 4, door: i ? 0 : .55 }); if (!c.group.parent) ctx.scene.add(c.group); c.group.position.set(x, L.RAIL_TOP, TZ[1]); c.group.updateMatrixWorld(true); parked.push(c); } catch (e) { console.warn('depot car: ' + e.message); } }
  return { group: g, parked, spots: { porter: V3(PLAT.x - 5.5, py, zf - .35), stoker: V3(5.3, 0, L.TRACK_Z[1] - 4.6), switchman: V3(-39.2, 0, TZ[0] + 3.6), bench: V3(PLAT.x - 1.6, py, zb + .25) } };
}

// demo: ?m=sets/depot = the platform with its props in the studio
export async function demo(ctx) { await (await import('../world/studio.js')).build(ctx, { size: 6 }); const K = await import('./depot_kit.js'); await build(ctx, { K });
  return { dur: 2, update() { ctx.setCam([6, 9, 14], [-9, 1, -8], 40); } }; }
