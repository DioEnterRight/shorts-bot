// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_range.js: 1940s desert test range with an army air base (exterior). Flat desert with a dirt road and wheel tracks, an observation deck with sandbags (field telephone,
// folding table), a test container on a cradle with opening doors, telegraph poles, a windsock; north of the deck the base: FUEL tank, hangar 2, control tower, two barracks, water tower,
// flagpole, gate with a guard hut and a sign board, fence, truck, drums and crates; shrubs, stones and dry grass. Explosions and smoke (option o.fx) can destroy the tank, the hangar
// and whatever stands at the car spot. Helper files: desert_range_kit.js (layout, light states, geometry, terrain, lettering, materials), desert_range_deck.js, desert_range_base.js,
// desert_range_flora.js, desert_range_fx.js; textures and rock materials from desert_cave_kit.js, plant shapes from desert_flora_kit.js.
// Units: metres, Y up, +X east, +Z south. Local origin = centre of the deck; the deck marks look SOUTH toward the container (z +27); the base lies north (z -38 ... -76). Terrain to 1.75 km.
// Light: states desert_range_dawn | desert_range_day (registered by desert_range_kit.js); pair with world/skies.js presets SKY_OF[state] (desert_dawn / desert_day, with the mesa backdrop).
// build(ctx, o) -> { group, update(t), set({ open, boom, smoke }), wheel, spots, cams, groundY(x, z), stats, fitShadow(cx, cz) }. Options: o.origin = [x, y, z] (default [0, 0, 1500];
//   translation only), o.fx (true: explosion system; false = none), o.theme ('bats' = the story preset: 'BATS' on the container), o.label (container stencil, 'TEST'),
//   o.sign (gate sign board, 'RESTRICTED AREA'), o.flag (flag colours [field, stripe] as sRGB hex, default an olive field with a sand stripe).
//   set.open   0-1   container doors (0 shut, 1 wide open: the trays show)
//   set.boom   [tTank, tHangar, tCar] seconds since each ignition (negative = not yet): flash 0-0.25 s, fireball to about 1.2 s, then a smoke column; from 0.08 s the tank / hangar are swapped for their wrecks
//   set.smoke  0-1   strength of the lasting smoke of the wrecks (default 1)
//   wheel      { group, radius, place(pos, roll, yaw, lean), hide() }: a loose car wheel; pos = ground contact (world), yaw 0 = rolling toward +Z
//   spots (WORLD) deckMarks[3], container, containerMouth, tankGap, hangarDoor, car (spot for a vehicle, empty), eaves[47], booms[3] (blast centres).
//   cams (WORLD) { deckBack, desertWide, turnToBase, tankGap, hangarDoor, boomWide, deckLow, container, gate }: [x, y, z, tx, ty, tz, fov].
// The set (terrain 1.75 km) overlaps the desert cave set if both stand at their default origins: show one at a time (group.visible).
// Example: const r = await build(ctx); ctx.setState('desert_range_day'); r.fitShadow(0, -30); r.set({ open: 1, boom: [2, -1, -1] }); r.update(t);
import * as THREE from 'three';
import * as L from '../core/layout.js';
import { Geo, ribbon, roadCol, spline, ROAD, buildTerrain, makeMats, newKit, finishKit, meshOf, ORIGIN, PX, registerRangeStates } from './desert_range_kit.js';
import { buildDeck, buildWindsock, buildPoles, buildContainer, buildWheel } from './desert_range_deck.js';
import { buildBase, rel } from './desert_range_base.js';
import { buildFlora } from './desert_range_flora.js';
import { buildFx } from './desert_range_fx.js';

const _sandC = new THREE.Color(.82, .66, .45);
// wheel tracks off the road: a loop at the container, branches to the deck, the car spot, the tank, the hangar front and the truck
const TRACKS = [[[-7.4, 17], [-6.6, 23], [-4.2, 28.2], [-.6, 30.4], [2.8, 29.4], [3.9, 26.4], [2, 23.6], [-2, 22.4], [-5.6, 22.6], [-7.3, 25.5]], [[-6.1, -4.5], [-3.6, -3.9], [-.6, -3.5], [2.6, -3.6]], [[-4.4, -22.5], [-1.2, -20.8], [3.6, -20.4], [9.5, -21]],
  [[-4, -33], [-8.5, -33.3], [-14, -33], [-19.5, -32.4]], [[-4, -39.5], [2, -41], [9, -42.6], [15, -44.5]], [[-4, -35.5], [6, -36.2], [16, -37.4], [24.5, -37.1]]].map(t => spline(t, .6));
// generic unit flag: a field with a horizontal stripe and a border (no national flag or insignia)
const flagTex = (util, c) => util.canvasTex(380, 230, (g, w, h) => { g.fillStyle = c[0]; g.fillRect(0, 0, w, h); g.fillStyle = c[1]; g.fillRect(0, h * .42, w, h * .16); g.strokeStyle = c[1]; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); });

export async function build(ctx, o = {}) {
  registerRangeStates(L);
  const { scene, util } = ctx, org = o.origin || ORIGIN, RX = org[0], RY = org[1], RZ = org[2], W = (x, y, z) => new THREE.Vector3(RX + x, RY + y, RZ + z);
  const R = util.rng(3643), mats = makeMats(ctx, { sign: o.sign, label: o.label || (o.theme === 'bats' ? 'BATS' : 'TEST') }), group = new THREE.Group(); group.name = 'desertRange'; group.position.set(RX, RY, RZ);
  mats.clothPlain = mats.cloth(null); mats.flagM = mats.cloth(flagTex(util, o.flag || ['#5d6341', '#cdbf96']));
  const terr = buildTerrain(mats.ground); group.add(terr.mesh);
  const GO = new Geo(); ribbon(GO, ROAD.filter(p => Math.hypot(p[0], p[1]) < 1300), 2.3, 14, terr.hAt, (x, z, u) => roadCol(x, z, u), .02);
  for (const t of TRACKS) ribbon(GO, t, 1.25, 10, terr.hAt, (x, z, u, s) => roadCol(x, z, u, Math.min(1, 6 * s, 6 * (1 - s)) * .85, 1.25), .034);
  meshOf(group, GO, mats.overlay, 'rangeRoad', false, true);
  // buildings: a static part and intact / destroyed pairs for the tank and the hangar
  const S = { stat: newKit(R), tank: newKit(R), tankW: newKit(R), hang: newKit(R), hangW: newKit(R) }, G = {};
  buildDeck(S.stat); buildWindsock(S.stat, group, mats, 3.4, 0, 8.5, 5.2); const nPoles = buildPoles(S.stat, terr.hAt), base = buildBase(S, group, mats, R);
  for (const k of Object.keys(S)) { G[k] = new THREE.Group(); G[k].name = 'range_' + k; group.add(G[k]); finishKit(S[k], G[k], mats, k); }
  const cont = buildContainer(ctx, group, mats, R), wheel = buildWheel(group, mats, R, org), flora = buildFlora(ctx, group, mats, terr.hAt, TRACKS, R);
  const [tx, tz] = rel(PX.fuelTank), [hx, hz] = rel(PX.hangar), [cx, cz] = rel(PX.car);
  const origins = [{ o: [tx + .3, 2.7, tz], s: [tx + .3, 2.3, tz], k: 1.0, g: [tx + .2, tz + .4, 6.6] }, { o: [hx + 1, 7.6, hz + 5], s: [hx + 1, 6.4, hz + 5], k: 1.25, g: [hx, hz + 14.5, 6.2] }, { o: [cx, 1.0, cz], s: [cx, .6, cz], k: .8, g: [cx, cz, 4.6] }];
  const fx = o.fx === false ? null : buildFx(ctx, group, mats, origins, R);
  scene.add(group); group.updateMatrixWorld(true);

  // light bounced off the sunlit sand (shadows are not blue-black, walls in shadow stay readable); strength follows the sun of the state
  const bounce = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); bounce.name = 'rangeBounce'; bounce.position.set(-RX, 1 - RY, -RZ); group.add(bounce);   // a hemisphere light points along its WORLD position: keep it at world (0, 1, 0) = straight up
  const state = { open: 0, boom: [-1, -1, -1], smoke: 1, t: 0 };
  const apply = () => { mats.refresh(); const bk = ctx.sun.intensity * Math.max(ctx.sunDir.y, 0); bounce.color.setRGB(1, .84, .34).multiplyScalar(.5 * bk); bounce.groundColor.copy(ctx.sun.color).multiply(_sandC).multiplyScalar(.55 * bk); cont.setOpen(state.open);
    const b = fx ? state.boom : [-1, -1, -1], tw = b[0] >= .08, hw = b[1] >= .08; G.tank.visible = !tw; G.tankW.visible = tw; G.hang.visible = !hw; G.hangW.visible = hw; fx && fx.apply(state.t, b, state.smoke); };
  apply();
  const cam = (p, t, fov) => [RX + p[0], RY + p[1], RZ + p[2], RX + t[0], RY + t[1], RZ + t[2], fov];
  const spots = {
    deckMarks: PX.deckMarks.map(p => W(p.x, p.y, p.z)), container: W(PX.container.x, 0, PX.container.z), containerMouth: W(cont.mouth.x, cont.mouth.y, cont.mouth.z), tankGap: W(tx - .2, .26, tz + .3), hangarDoor: W(hx, 2.4, hz + 11), car: W(PX.car.x, 0, PX.car.z),
    eaves: base.eaves.map(e => W(e[0], e[1], e[2])), booms: origins.map(q => W(q.o[0], q.o[1], q.o[2])) };
  const cams = {
    deckBack: cam([.4, 3.4, -9], [0, 1.3, 20], 48),               // behind the deck: the marks and the container against the light (dawn)
    desertWide: cam([-3, 1.7, 34], [0, 2.0, 120], 55),           // the empty desert to the south: road, telegraph poles, mesas
    turnToBase: cam([3.5, 2.6, 7.5], [2, 2.8, -50], 52),         // from the deck to the north: the only roofs far and wide
    tankGap: cam([tx + 1.5, .36, tz + 3.3], [tx + .6, .3, tz], 40),   // macro of the dark gap under the tank
    hangarDoor: cam([hx - 1.5, 1.7, hz + 23], [hx, 3.6, hz + 11], 46),   // the half-open hangar doors from 12 m
    boomWide: cam([-6, 13, 62], [-3, 3.5, -40], 50),             // all three blasts in one frame (tank left, hangar, car spot), the deck low in the foreground
    deckLow: cam([1.5, 3.0, -5.5], [0, 1.2, 20], 48),            // the deck from behind and above: sandbags, telephone crate, table, the container beyond
    container: cam([1.7, 1.5, 23.6], [0, 1.1, 27], 44),          // the test container from 4 m (doors, trays, cradle)
    gate: cam([-1, 2.4, -14], [-7, 3.6, -40], 46),               // the gate with the guard hut and the sign, the tank and the tower behind
  };
  // sun shadow map (100 x 100 m) centred at the local point (cx, cz)
  const fitShadow = (cx = 0, cz = 0) => ctx.setShadow({ cx: RX + cx, cz: RZ + cz, half: 50, dist: 110, near: 10, far: 210, bias: -.00025, normalBias: .035 });
  return { group, spots, cams, wheel, stats: { ...flora.stats, poles: nPoles }, groundY: (x, z) => RY + terr.hAt(x - RX, z - RZ), state, fitShadow,
    set(q) { if (q.open !== undefined) state.open = q.open; if (q.boom) state.boom = [q.boom[0] ?? -1, q.boom[1] ?? -1, q.boom[2] ?? -1]; if (q.smoke !== undefined) state.smoke = q.smoke; apply(); },
    update(t) { state.t = t; apply(); } };
}
