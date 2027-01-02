// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/depot_demo.js: the whole depot set assembled and lit, with the locomotive standing on track 1, as a gallery of three fixed 9:16 views (?m=sets/depot_demo, t = view number).
// A 1905 mountain railway depot on a sunny morning: cinder yard with puddles, two tracks, engine shed, water tower, sand house, freight office, coal bunker, station platform,
// crates, barrels, signal, telegraph poles, parked boxcars and a forested hill (modules: sets/yard.js, sets/depot_kit.js, sets/dock.js, sets/depot.js, props/loco.js, props/car.js).
// Exports:
//   assemble(ctx, o) → { sky, yard, loco, cars, items, depot, dock, pile }   builds everything and applies the light state 'yard' (core/layout.js); a film calls this once.
//     o.cars = number of boxcars coupled behind the tender on track 1 (default 2), o.steam = false leaves out smoke and mist. items = { shed, waterTower, sandHouse, office, coalBunker, lampPost }.
//   VIEWS = [{ pos, look, fov, sh }]: camera position, look-at point, vertical fov (degrees), shadow-map window { cx, cz, half } (m) centred on what the view shows.
//   demo(ctx) → { dur, update(t) }: t = 0 wide establishing view from high above the camera-side dock · 1 medium view at the engine shed and water tower · 2 low view along the station platform.
// Pattern for a film: const D = await assemble(ctx); then every frame ctx.setCam(pos, look, fov), ctx.setState('yard') and ctx.setShadow(view shadow window) for the shot's distance.
// World: metres, Y up, ground y = 0, tracks along X at z = L.TRACK_Z (track 1 = TRACK_Z[0] = 0, track 2 = TRACK_Z[1] = -4.5), the locomotive faces +X with its boiler centre at x = 0.
// The hill and forest lie toward -X -Z; the sun is low on the left (-X, +Z), so views looking toward -X -Z are in side light and backlight.
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { plume, mist } from '../kit/steam.js';
import { dock, sacks, PILE } from './dock.js';
import * as DEPOT from './depot.js';

export async function assemble(ctx, { cars: nCars = 2, steam = true } = {}) {
  const { scene } = ctx, TZ = L.TRACK_Z;
  // sky first (its dome is baked into the 'yard' sky light), then the ground, tracks and hill
  ctx.setState('yard', false, true);
  const sky = await (await import('../world/sky_simple.js')).build(ctx, { state: 'gold' }); sky.bake('yard'); ctx.setState('yard', false, true);
  const yard = await (await import('./yard.js')).build(ctx, { x0: -60.6 });                              // the tracks end inside the engine shed
  // soft fill for the shadows (blue-violet from above, warm bounce from the ground) and a cool shadowless fill from the front left (lifts the smokebox front and pilot in shadow)
  scene.add(new THREE.HemisphereLight(0xc4ccff, 0x8a6650, .38));
  { const f = new THREE.DirectionalLight(new THREE.Color(.78, .84, 1), .7); f.position.set(30, 14, 6); f.target.position.set(0, 2, 0); scene.add(f, f.target); }

  // locomotive on track 1; a clear headlight glass over a silver reflector instead of a dark disc
  const loco = await (await import('../props/loco.js')).build(ctx);
  if (!loco.group.parent) scene.add(loco.group); loco.group.position.set(0, L.RAIL_TOP, TZ[0]); loco.set?.({ wheel: .5 });
  { const lens = loco.group.getObjectByName('headlightLens'), refl = loco.group.getObjectByName('headlightReflector');
    if (lens) lens.material = ctx.keepAlpha(new THREE.MeshPhysicalMaterial({ color: 0xe6eef2, roughness: .03, metalness: 0, clearcoat: 1, clearcoatRoughness: .03, envMapIntensity: 2.4, opacity: .22, transparent: true }));
    if (refl) refl.material = new THREE.MeshStandardMaterial({ color: 0xd8dde2, metalness: 1, roughness: .16, envMapIntensity: 1.6 }); }
  loco.group.updateMatrixWorld(true);

  // buildings: all square to the track and facing it (a wide view from above shows any turn toward the camera)
  const K = await import('./depot_kit.js'), items = {};
  const add = (name, o, x, z, yaw = 0, s = 1) => { o.position.set(x, 0, z); o.rotation.y = yaw; o.scale.setScalar(s); scene.add(o); items[name] = o; return o; };
  // engine shed exactly on the tracks: front perpendicular to the track, both entrances on the track axes (entrance spacing 2 · W · .235 = track spacing), no floor (the track runs inside), doors open
  add('shed', K.shed(ctx, { seed: 1, W: Math.abs(TZ[0] - TZ[1]) / .47, D: 17, floor: false, open: [1.5, 1.46] }), -53, (TZ[0] + TZ[1]) / 2, Math.PI / 2).scale.set(1, 1.3, 1);
  add('waterTower', K.waterTower(ctx, {}), -36, TZ[1] - 4.9, 0, 1.22);
  add('sandHouse', K.sandHouse(ctx, {}), -44.5, -16.5, 0, 1.2);
  add('office', K.office(ctx, {}), DEPOT.OFFICE.x, DEPOT.OFFICE.z, 0).scale.set(1, 1.28, 1);
  add('coalBunker', K.coalBunker(ctx, {}), 2.6, TZ[1] - 4.2, 0);
  add('lampPost', K.lampPost(ctx, {}), -34, 2.9, .8);                                                    // beside track 1 behind the last boxcar
  // buildings darker and less saturated than the kit's studio tones (old barn red, weathered grey boards)
  { const seen = new Set(); for (const n of ['shed', 'office', 'sandHouse', 'coalBunker', 'waterTower']) items[n].traverse(m => { if (m.isMesh && m.material?.map && !seen.has(m.material)) { seen.add(m.material); m.material.color.multiplyScalar(n === 'shed' ? .62 : .8); } }); }
  // freight dock along track 1 on the camera side, a heap of full sacks at its far end
  const dk = dock(ctx, { L: 8.8, W: 3.7, H: 1.05, seed: 7 }); dk.position.set(.9, 0, 4.65); scene.add(dk);
  const pile = sacks(PILE, { seed: 5, s: 1.18 }); pile.position.set(-2.0, 1.05, 3.75); pile.rotation.y = .5; scene.add(pile);

  // boxcars coupled behind the tender on track 1, then depot life (platform, goods, signal, telegraph, two boxcars parked on track 2)
  const CM = await import('../props/car.js'), cars = []; let cx = (loco.dims?.rear ?? -9.76) - .1;
  for (let i = 0; i < nCars; i++) { const c = await CM.build(ctx, { seed: i + 1 }); if (!c.group.parent) scene.add(c.group);
    c.x = cx - c.dims.L / 2; c.group.position.set(c.x, L.RAIL_TOP, TZ[0]); c.group.updateMatrixWorld(true); cx -= c.dims.L + .06; cars.push(c); }
  const depot = await DEPOT.build(ctx, { K, CM });

  // smoke from the shed's smoke jacks, a distant chimney, the office stove pipe and the standing locomotive; low mist over the meadow and a warm haze behind the train
  if (steam) { const sv = items.shed.position, wt = items.waterTower.position, of = items.office.position, st = loco.anchors.stackTop.clone().applyMatrix4(loco.group.matrixWorld), lit = [1.5, 1.42, 1.36], dark = [.86, .86, .96];
    plume(ctx, { pos: [sv.x + 2.5, 12.2, sv.z - 1], dir: [.2, 1.7, .05], n: 40, life: 8, r0: .3, r1: 1.9, spread: .16, dens: .5, back: .5, lit, dark, seed: 2 });
    plume(ctx, { pos: [sv.x - 3, 12.2, sv.z + 3], dir: [.16, 1.5, .06], n: 36, life: 8, r0: .28, r1: 1.7, spread: .15, dens: .44, back: .5, lit, dark, seed: 5 });
    plume(ctx, { pos: [wt.x - 9, 1.2, wt.z - 6], dir: [.12, 1.6, .03], n: 40, life: 10, r0: .4, r1: 2.1, spread: .18, dens: .36, back: .5, lit, dark, seed: 8 });
    plume(ctx, { pos: [of.x - 1, 4.9, of.z - 1], dir: [.14, 1.1, .03], n: 22, life: 7, r0: .14, r1: 1.1, spread: .1, dens: .3, back: .5, lit, dark, seed: 12 });
    plume(ctx, { pos: [st.x, st.y + .05, st.z], dir: [-.22, 1.2, 0], n: 26, life: 6, r0: .2, r1: 1.4, spread: .1, dens: .22, back: .7, lit: [1.0, .92, .84], dark: [.30, .30, .38], seed: 11 });
    { const [mx, mz] = yard.place(70, -6); mist(ctx, { box: [mx - 46, mz - 30, mx + 46, mz + 30], y: 1.1, n: 18, r: 8, dens: .028, back: .5, seed: 3 }); }
    { const [mx, mz] = yard.place(40, 0); mist(ctx, { box: [mx - 26, mz - 14, mx + 26, mz + 14], y: 1.0, n: 20, r: 7, dens: .05, back: .5, lit: [1.5, 1.25, 1.0], dark: [.8, .72, .74], seed: 9 }); } }
  return { sky, yard, loco, cars, items, depot, dock: dk, pile };
}

export const VIEWS = [
  // 0 wide establishing: high above the camera-side dock, the locomotive and its train lead the eye along the tracks to the shed, office, water tower and the forested hill
  { pos: [17.6, 10.6, 6.8], look: [-9, 1.5, -.5], fov: 58, sh: { cx: -12, cz: -4, half: 50 } },
  // 1 medium: from the camera side of track 1, past the lamp post across the boxcars (end of the train and the parked ones) to the open engine shed and the water tower
  { pos: [-24, 3.4, 14], look: [-41, 6, -6.5], fov: 54, sh: { cx: -38, cz: -4, half: 26 } },
  // 2 low along the station platform toward the shed: track 2 on the left, the platform with hand cart, barrels and bench on the right under the office porch, water tower and shed at the end
  { pos: [.5, 1.15, -6.2], look: [-16, 1.5, -8.9], fov: 50, sh: { cx: -10, cz: -7, half: 20 } },
];

export async function demo(ctx) {
  const D = await assemble(ctx);
  window.SET = D;   // debugging handle
  const vi = t => Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6)));
  return { dur: VIEWS.length, camAt: t => { const v = VIEWS[vi(t)]; return [...v.pos, ...v.look, v.fov]; },
    update(t) { const v = VIEWS[vi(t)];
      ctx.setCam(v.pos, v.look, v.fov); ctx.setState('yard'); ctx.setShadow(v.sh);
      ctx.setFocus(new THREE.Vector3(...v.look).distanceTo(new THREE.Vector3(...v.pos)), { max: 0 }); } };
}
