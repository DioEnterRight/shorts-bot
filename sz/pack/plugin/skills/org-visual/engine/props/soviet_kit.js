// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/soviet_kit.js: Soviet equipment of the winter war (1939–40), modelled in code in real metres (three.js r170) with the geometry kit of props/winter_gear.js.
// Every function returns { group, … } with the origin on the ground at its centre and adds nothing to the scene. The vehicles and the gun face +Z (rotation.y = yaw, as for characters).
// Insignia: none drawn (no red stars on these pieces); snow from kit/winter_snow.js through winter_gear's snowMat / snowCap.
//   fieldGun(ctx, { snow, elev, seed })        76 mm regimental gun M1927: short barrel, flat shield, box trail, two wooden spoked wheels (track 1.42 m, wheel Ø 1.24 m)
//                                              → { group, elev, slide, muzzle, breech, wheels, setElev(a), recoil(k), roll(a) }: elevation (rad), recoil 0–1 (the barrel slides 55 cm back), wheel roll (rad)
//   shellCrate(ctx, { open, snow, seed })      crate of gun rounds (open: a row of eight rounds, closed: a snow pillow on the lid)                  → { group }
//   sled(ctx, { load, snow, seed })            horse-drawn supply sled with crates under a tarp, snow on top                                     → { group, bed }
//   campfire(ctx, { I, lit, seed })            logs, flames (animated shader), a kettle on a tripod, PointLight (decay 2); update(t) flickers       → { group, light, flames, embers, set(k), update(t), smoke }
//   marker(ctx, { snow, seed, tilt })          a fallen soldier's marker: a rifle stuck bayonet-down in the snow with an SSh-36 helmet on its butt  → { group, rifle, helmet }
//   markerField(ctx, { area, n, h, seed, skip, cast })   the same marker as two InstancedMesh in loose military rows on the ground h(x, z)  → { group, rifles, helmets, pts, count }
//   signpost(ctx, { snow, seed, h })           wooden signpost with blank arrows (no text)                                                     → { group }
//   telegraphPole(ctx, { h, snow, seed })      telegraph pole with a cross arm and porcelain insulators                                         → { group, pins, h }
//   poles(ctx, { pts, h, ground, sag, snow })  a line of poles (instanced) with sagging wires; pts = [[x, z], …] in world space                  → { group, poles, wires, count }
// build(ctx, { item = 'fieldGun', ...o }) → one piece by name (the names above, o = its options).
// demo(ctx): sheet of the field gun on world/showcase.js; the views are listed above demo() at the end of the file.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, fbm, clamp, lerp, sst } from '../core/util.js';
import * as K from './winter_gear.js';
const { V3, M4, tf, box, bx, cyl, sph, torus, lathe, circ, rrect, cr, loft, sweep, tube, sheet, organic, fin, wood, rivets, asm, MAT, C, crate, snowMat, snowCap, snowBlob, snowMound, additive, halo, cartridgeGeo } = K;

const { PI, sin, cos, abs, sqrt, hypot, floor, ceil, round, min, max, pow, atan2, exp } = Math, TAU = PI * 2;
const FLAT = () => 0, FIELD = { x0: -49, x1: 49, z0: -41, z1: 41 };   // default ground (flat, y = 0) and marker-field area
const S = { green: '#586052', greenD: '#434840', greenL: '#7e8474', tyre: '#2c2d30', wheel: '#574a40', helmet: '#4f5546', helmetL: '#767a66', canvas: '#777261', canvasD: '#5c574a', burlap: '#8e8572', stock: '#684b3c', stockD: '#4c372c',
  bark: '#54463d', barkD: '#3a2f29', logEnd: '#a8957a', char: '#1b1917', ash: '#4a4541', stone: '#7d7b7e', kettle: '#232327', rope: '#9e8f72', pole: '#4e433d', porcelain: '#d2d5cf', sledWood: '#6f6152', sledWoodD: '#54493f' };
const gunPaint = (seed = 1, o = {}) => ({ v: .11, f: 5, seed, wear: { c: S.greenL, k: .5, t: .6, s: .1, f: 12 }, edge: { c: S.greenL, k: .7 }, ...o });
const anchor = (G, name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); G.add(o); return o; };
const snowAt = (G, m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); G.add(m); return m; };
const extrude = (pts, holes, depth, bevel = .004) => { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  return new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 }); };
const RX = g => g.applyMatrix4(new THREE.Matrix4().makeRotationZ(-PI / 2));   // Y axis → X axis
const RZ = g => g.applyMatrix4(new THREE.Matrix4().makeRotationX(PI / 2));    // Y axis → Z axis

// ── FIELD GUN ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
function wheelParts(seed) {   // wheel axle = X (hub cap toward +X), centre at the origin, diameter 1.24 m
  const B = asm(), R = rng(seed * 19 + 3), wo = (s, o = {}) => ({ seed: seed + s, v: .13, f: 5, wear: { c: S.green, k: .5, t: .5, s: .2, f: 7 }, ...o });
  B.add('iron', fin(RX(lathe([[.578, -.036], [.616, -.042], [.623, -.036], [.623, .036], [.616, .042], [.578, .036], [.578, -.036]], 44)), S.tyre, { v: .14, f: 7, wear: { c: C.rust, k: .22, f: 16 } }));          // steel tyre
  B.add('wood', wood(RX(lathe([[.512, -.031], [.580, -.033], [.580, .033], [.512, .031], [.512, -.031]], 44)), S.wheel, 'x', wo(1)));                                                                       // wooden felloe
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + .1; B.add('wood', RX(tf(wood(box(.445, .038, .052, .011), S.wheel, 'x', wo(i + 2)), .305 * cos(a), 0, -.305 * sin(a), 0, a, 0))); }                  // spokes
  B.add('iron', fin(RX(lathe([[0, -.10], [.058, -.10], [.088, -.07], [.098, -.03], [.098, .03], [.088, .07], [.062, .112], [.04, .14], [.022, .15], [0, .151]], 20)), S.green, gunPaint(seed)));                // wheel hub
  B.add('iron', rivets(Array.from({ length: 8 }, (_, i) => [.074, .075 * cos(i / 8 * TAU), .075 * sin(i / 8 * TAU)]), .009, S.greenD), rivets(Array.from({ length: 12 }, (_, i) => [.037, .548 * cos(i / 12 * TAU + .1), .548 * sin(i / 12 * TAU + .1)]), .007, S.tyre));
  return B;
}
export function fieldGun(ctx, { snow = true, elev = .06, seed = 1 } = {}) {
  const A = asm('fieldGun'), G = new THREE.Group(), ax = .62, gp = gunPaint; G.name = 'fieldGun';
  // carriage: box trail from the axle backward, spade, towing eye, handles
  const tr = []; for (let j = 0; j <= 16; j++) { const u = j / 16, z = lerp(.28, -2.3, u), top = lerp(.80, .19, pow(u, .92)), hh = lerp(.22, .10, u), w = lerp(.30, .13, pow(u, .8)); tr.push(rrect(w, hh, .014, 2).map(([a, b]) => [a, top - hh / 2 + b, z])); }
  A.add('iron', fin(loft(tr), S.green, gp(1, { ao: .15 })));
  const rv = []; for (let i = 0; i < 11; i++) { const u = (i + .5) / 11, z = lerp(.2, -2.25, u), top = lerp(.80, .19, pow(u, .92)), w = lerp(.30, .13, pow(u, .8)); for (const s of [-1, 1]) rv.push([s * (w / 2 + .001), top - .03, z], [s * (w / 2 + .001), top - lerp(.19, .08, u), z]); } A.add('iron', rivets(rv, .0065, S.greenD));
  A.add('iron', fin(tf(box(.34, .30, .028, .008), 0, .10, -2.36, -.42), S.greenD, gp(2, { wear: { c: C.steelL, k: .5, t: .5, f: 9 } })), fin(tf(box(.05, .12, .22, .01), 0, .17, -2.27, -.2), S.green, gp(3)), fin(tf(torus(.05, .015, 7, 18), 0, .235, -2.44, PI / 2), S.greenD, gp(4)));
  A.add('iron', fin(tf(cyl(.017, .017, .56, 8), 0, .27, -2.05, 0, 0, PI / 2), S.greenD, gp(5)), fin(tf(sph(.026, 8, 6), .28, .27, -2.05), S.greenD, gp(5)), fin(tf(sph(.026, 8, 6), -.28, .27, -2.05), S.greenD, gp(5)));
  A.add('iron', fin(tf(cyl(.046, .046, 1.56, 14), 0, ax, 0, 0, 0, PI / 2), S.greenD, gp(6)), fin(tf(box(.52, .15, .18, .02), 0, ax + .02, 0), S.green, gp(7)));                                                  // axle
  for (const s of [-1, 1]) A.add('iron', fin(tf(box(.022, .34, .42, .008), s * .135, .80, -.02), S.green, gp(8 + s)), fin(tf(cyl(.04, .04, .05, 12), s * .15, .86, -.02, 0, 0, PI / 2), S.greenD, gp(9)));          // cheeks with trunnions
  // shield: flat plate with bevelled corners, cut-out for the barrel, sight window, folding lower part
  const hole = [[-.125, .20], [.125, .20], ...Array.from({ length: 11 }, (_, i) => { const a = i / 10 * PI; return [.125 * cos(a), .47 + .125 * sin(a)]; })];
  const sg = extrude([[-.63, 0], [.63, 0], [.63, .78], [.45, 1.0], [-.45, 1.0], [-.63, .78]], [hole, [[-.43, .64], [-.31, .64], [-.31, .75], [-.43, .75]]], .014);
  A.add('iron', fin(tf(sg, 0, .45, .16, -.075), S.green, gp(11, { f: 3, mod: (x, y, z, q) => q.multiplyScalar(1 - .1 * sst(.5, .62, fbm(x * 9, y * 1.3, 2))) })));
  const srv = []; for (let i = 0; i < 6; i++) { const y = .52 + i * .125; srv.push([-.59, y, .178 - (y - .45) * .075], [.59, y, .178 - (y - .45) * .075]); } for (let i = 0; i < 7; i++) srv.push([-.39 + i * .13, 1.41, .178 - .96 * .075]); for (let i = 0; i < 5; i++) srv.push([-.17, .68 + i * .09, .178 - (.23 + i * .09) * .075], [.17, .68 + i * .09, .178 - (.23 + i * .09) * .075]);
  A.add('iron', rivets(srv, .008, S.greenD), fin(tf(box(1.22, .25, .014, .004), 0, .36, .215, .42), S.green, gp(12)), fin(tf(cyl(.012, .012, 1.2, 8), 0, .455, .165, 0, 0, PI / 2), S.greenD, gp(13)));
  for (const s of [-1, 1]) A.add('iron', fin(tf(box(.03, .9, .02, .005), s * .3, .9, .145, -.075), S.greenD, gp(14)));
  A.add('iron', fin(tf(box(1.24, .022, .012, .004), 0, 1.215, .126, -.075), S.greenD, gp(16)), ...[-.5, 0, .5].map(x => fin(tf(cyl(.013, .013, .12, 8), x, 1.215, .118, 0, 0, PI / 2), S.greenD, gp(16))));   // hinge of the folding upper part of the shield
  // hand wheels and the sight on the left side
  const hw = (x, y, z, ry) => { const g = [fin(tf(torus(.085, .009, 6, 20), x, y, z, 0, ry, 0), S.greenD, gp(15))]; for (let i = 0; i < 3; i++) g.push(fin(tf(cyl(.006, .006, .16, 6), x, y, z, 0, ry, i * PI / 3), S.greenD, gp(15))); return g; };
  A.add('iron', hw(-.215, .86, -.3, PI / 2), hw(-.19, .70, -.42, .4), fin(tf(cyl(.012, .012, .1, 8), -.17, .86, -.3, 0, 0, PI / 2), S.greenD, gp(15)));
  A.done({ into: G });
  // wheels
  const wheels = [-1, 1].map(s => { const o = new THREE.Group(), w = wheelParts(seed + (s > 0 ? 5 : 0)).done(); o.position.set(s * .71, ax, 0); o.rotation.y = s < 0 ? PI : 0; o.add(w); G.add(o); return w; });
  // cradle and barrel: the group elev turns about the trunnions, slide moves back in recoil
  const EL = new THREE.Group(), SL = new THREE.Group(), E = asm('fieldGun:cradle'), B = asm('fieldGun:barrel'); EL.position.set(0, .86, -.02); EL.name = 'elev'; SL.name = 'slide'; G.add(EL); EL.add(SL);
  E.add('iron', fin(tf(box(.20, .13, 1.02, .022), 0, -.085, .27), S.green, gp(20)), fin(RZ(lathe([[0, -.16], [.05, -.16], [.060, -.14], [.060, .80], [.054, .83], [.03, .85], [0, .852]], 18)).translate(0, -.10, 0), S.green, gp(21)), fin(tf(cyl(.064, .064, .035, 16), 0, -.10, .62, PI / 2), S.greenD, gp(22)), fin(tf(cyl(.064, .064, .035, 16), 0, -.10, .1, PI / 2), S.greenD, gp(22)));
  E.add('iron', fin(tf(box(.05, .1, .07, .01), -.17, .08, -.30), S.greenD, gp(23)), fin(tf(cyl(.022, .022, .13, 10), -.17, .17, -.30), C.steelD, { v: .1 }), fin(tf(cyl(.027, .027, .05, 10), -.17, .245, -.30, 0, 0, PI / 2), C.steelD, { v: .1 }));   // panoramic sight
  B.add('iron', fin(RZ(lathe([[0, -.47], [.098, -.47], [.105, -.455], [.105, -.31], [.088, -.285], [.076, -.2], [.068, .55], [.063, .70], [.071, .722], [.073, .80], [.067, .818], [.047, .812], [.041, .75]], 26)), S.green, gp(24, { f: 4 })));
  B.add('paint', fin(tf(new THREE.CircleGeometry(.042, 18), 0, 0, .752), C.soot, { v: 0 }));
  B.add('iron', fin(tf(cyl(.080, .080, .034, 20), 0, 0, .12, PI / 2), S.greenD, gp(25)), fin(tf(cyl(.074, .074, .03, 20), 0, 0, .46, PI / 2), S.greenD, gp(25)), fin(tf(box(.215, .225, .16, .022), 0, 0, -.50), S.green, gp(26)), fin(tf(box(.13, .13, .03, .01), 0, 0, -.585), C.steelD, { v: .1 }));
  B.add('iron', fin(tube([[.105, .02, -.5], [.165, .05, -.48], [.19, .13, -.45]], .011, { n: 10, rs: 7 }), C.steelD, { v: .1 }), fin(tf(sph(.02, 10, 8), .19, .14, -.447), C.steelL, { v: .1 }));
  E.done({ into: EL }); B.done({ into: SL });
  const muzzle = anchor(SL, 'muzzle', 0, 0, .82), breech = anchor(SL, 'breech', 0, 0, -.6);
  if (snow) { snowAt(SL, snowBlob(ctx, .12, .04, .95, seed), 0, .066, .2); snowAt(G, snowBlob(ctx, .86, .05, .07, seed + 1), 0, 1.445, .088, -.075); for (const s of [-1, 1]) { snowAt(G, snowBlob(ctx, .095, .04, .62, seed + 2 + s), s * .71, 1.238, 0); snowAt(G, snowMound(ctx, .32, .07, seed + 5 + s, .6), s * .71, 0, .05); }
    snowAt(G, snowBlob(ctx, .2, .035, 1.5, seed + 4), 0, .44, -1.25, .262); snowAt(G, snowMound(ctx, .36, .1, seed + 9), 0, 0, -2.36); }
  const setElev = a => { EL.rotation.x = -a; }, recoil = k => { SL.position.z = -.55 * clamp(k); }, roll = a => { wheels[0].rotation.x = -a; wheels[1].rotation.x = a; };
  setElev(elev);
  return { group: G, elev: EL, slide: SL, muzzle, breech, wheels, setElev, recoil, roll };
}

// ── SHELL CRATE ─────────────────────────────────────────────────────────────────────────────────────────────────────
const shellGeo = () => fin(RZ(lathe([[0, 0], [.044, 0], [.046, .004], [.0425, .007], [.042, .19], [.0388, .196], [.0385, .204], [.0396, .206], [.0396, .219], [.0382, .221], [.0382, .30], [.031, .352], [.019, .388], [.011, .398], [.008, .408], [0, .41]], 18)), C.brass,
  { v: .06, f: 20, mod: (x, y, z, q) => { if (z > .40) q.set(C.steelL); else if (z > .388) q.set(C.brassD); else if (z > .221) q.set('#3c4038'); else if (z > .205) q.set(C.copper); else if (z > .196) q.set('#3c4038'); } });   // axis toward +Z: brass case, dark shell with a copper driving band, fuze
export function shellCrate(ctx, { open = true, snow = true, seed = 1 } = {}) {
  const w = .94, h = .30, d = .50, A = asm('shellCrate'); A.put(crate(w, h, d, { lid: open ? 1 : 0, seed, col: C.olive }));
  if (open) { const n = 8, sp = (w - .08) / n; for (let i = 0; i < n; i++) A.add('metal', shellGeo().applyMatrix4(M4(-w / 2 + .04 + sp * (i + .5), .075 + .002 * (i % 3), d / 2 - .035, 0, PI + (i % 2 ? .012 : -.01), 0)));
    for (const z of [.12, -.11]) A.add('wood', tf(wood(box(w - .05, .06, .022, .004), C.plank, 'x', { seed: seed + 9 }), 0, .048, z)); }
  const G = A.done(); if (snow && !open) snowAt(G, snowCap(ctx, { w: w * .92, d: d * .9, t: .07, seed, round: .3 }), 0, h + .016, 0);
  return { group: G };
}

// ── SLED ────────────────────────────────────────────────────────────────────────────────────────────────────────────────
export function sled(ctx, { load = true, snow = true, seed = 1 } = {}) {
  const A = asm('sled'), G = new THREE.Group(), rx = .43, bedY = .34, z0 = -1.3, z1 = .95, wo = (s, o = {}) => ({ seed: seed + s, v: .13, f: 5, ...o }); G.name = 'sled';
  for (const s of [-1, 1]) { const path = [[s * rx, .04, -1.38]]; for (let i = 0; i <= 11; i++) path.push([s * rx, .04, -1.2 + i * .2]); for (let i = 1; i <= 9; i++) { const a = i / 9 * 1.25; path.push([s * rx, .04 + .46 * (1 - cos(a)), 1.0 + .46 * sin(a)]); }
    A.add('wood', wood(sweep(path, u => rrect(.062, .07 - .02 * sst(.7, 1, u), .012, 2), { up: [0, 1, 0] }), S.sledWood, 'z', wo(s + 2, { mod: (x, y, z, q) => q.multiplyScalar(1 - .25 * (1 - sst(0, .05, y))) })));
    A.add('iron', fin(sweep(path.slice(0, 16).map(p => [p[0], p[1] - .036, p[2]]), () => rrect(.05, .006, .002, 1), { up: [0, 1, 0] }), C.steelD, { v: .12 }));                                    // steel runner
    for (const z of [-1.0, -.2, .62]) A.add('wood', tf(wood(box(.055, .27, .07, .01), S.sledWoodD, 'y', wo(z * 7 + 9)), s * rx, .2, z));                                                           // stanchions
    A.add('wood', wood(tube([[s * (rx + .05), .25, .7], [s * .52, .15, 1.6], [s * .47, .07, 2.6], [s * .40, .075, 3.25], [s * .38, .16, 3.5]], u => .028 - .008 * u, { n: 26, rs: 8 }), S.sledWood, 'z', wo(s + 30)));   // shafts
    A.add('wood', tf(wood(box(.04, .05, z1 - z0, .01), S.sledWoodD, 'z', wo(s + 40)), s * .56, bedY + .26, (z0 + z1) / 2, 0, 0, -s * .12));                                                         // top rail of the side
    for (let i = 0; i < 6; i++) A.add('wood', tf(wood(box(.03, .30, .045, .008), S.sledWood, 'y', wo(i + 50)), s * .535, bedY + .13, z0 + .08 + i * (z1 - z0 - .16) / 5, 0, 0, -s * .2)); }
  for (const z of [-1.0, -.2, .62]) A.add('wood', tf(wood(box(1.06, .07, .08, .012), S.sledWoodD, 'x', wo(z * 5 + 60)), 0, bedY - .04, z));                                                         // cross beams
  A.add('wood', wood(tube([[-rx, .035 + .46 * (1 - cos(1.25)), 1.0 + .46 * sin(1.25)], [rx, .035 + .46 * (1 - cos(1.25)), 1.0 + .46 * sin(1.25)]], .028, { n: 2, rs: 8 }), S.sledWoodD, 'x', wo(70)));  // front cross bar
  for (let i = 0; i < 6; i++) A.add('wood', tf(wood(box(.158, .026, z1 - z0, .006), i % 2 ? S.sledWood : S.sledWoodD, 'z', wo(i + 80)), -.4 + i * .16, bedY + .012, (z0 + z1) / 2 + (i % 2 ? .02 : -.015)));   // bed floor
  for (const z of [z0 + .02, z1 - .02]) A.add('wood', tf(wood(box(1.08, .2, .03, .008), S.sledWood, 'x', wo(z + 90)), 0, bedY + .12, z));                                                            // end boards
  const by = bedY + .027; let tarpY = null;
  if (load) { A.put(crate(.82, .30, .44, { seed: seed + 1, rope: true }), M4(-.02, by, .48, 0, PI / 2 + .04, 0)); A.put(crate(.7, .26, .4, { seed: seed + 2, col: C.oliveL, mark: false }), M4(.03, by + .30, .45, 0, PI / 2 - .12, 0));
    A.put(crate(.52, .24, .36, { seed: seed + 3, col: C.oliveD }), M4(-.2, by, -1.06, 0, .1, 0));
    // tarp over the load: height = round humps over the three crates under it, the edges hang to the bed floor
    const cz = -.42, tw = .98, tl = 1.0, hump = (x, z) => { const a = exp(-pow((x + .16) / .30, 2) - pow((z - cz + .2) / .30, 2)) * .46, b = exp(-pow((x - .2) / .28, 2) - pow((z - cz - .18) / .30, 2)) * .40, c = exp(-pow(x / .5, 4) - pow((z - cz) / .52, 4)) * .30; return max(a, b, c) + .06 * (a + b); };
    tarpY = (x, z) => { const e = max(abs(x) / (tw / 2), abs(z - cz) / (tl / 2)), hang = sst(.78, 1, e); return by + .012 + hump(x, z) * (1 - .93 * hang) + .014 * (fbm(x * 9 + 3, z * 9 + 5, 3) - .5) * (1 - hang) + .012 * sin((x + z) * 38) * hang * (1 - hang) * 4; };
    A.add('matte', fin(sheet(44, 44, (u, v) => { const x = (u - .5) * tw, z = cz + (v - .5) * tl; return [x * (1 + .03 * sin(v * 23)), tarpY(x, z), z * 1 + .0 + .015 * sin(u * 19)]; }, .004), S.canvas, { v: .12, f: 7, mod: (x, y, z, q) => q.multiplyScalar(1 - .22 * sst(.52, .6, fbm(x * 5 + 1, z * 5 + y * 3, 3)) - .12 * (1 - sst(by, by + .12, y))) }));
    for (const zr of [cz - .2, cz + .22]) { const pts = []; for (let i = 0; i <= 30; i++) { const x = (i / 30 - .5) * (tw + .14); pts.push([x, max(tarpY(clamp(x, -tw / 2, tw / 2), zr), by + .05) + .012, zr + .02 * sin(i * .4)]); } A.add('matte', fin(tube(pts, .009, { raw: true, rs: 6 }), S.rope, { v: .16, f: 80 })); }
    A.add('matte', fin(tf(organic(new THREE.IcosahedronGeometry(1, 3), v => { const k = 1 + .14 * (fbm(v.x * 2 + 4, v.y * 2 + v.z * 2, 3) - .5) * 2, nk = v.y > .55 ? 1 - .55 * sst(.55, .8, v.y) + .25 * sst(.86, 1, v.y) : 1; v.set(v.x * .15 * k * nk, (v.y < -.6 ? -.6 : v.y) * .2 * k, v.z * .13 * k * nk); }), .3, by + .12, -.92, .12, .3, -.2), S.burlap, { v: .14, f: 30, ao: .2 }));   // sack
    A.add('matte', fin(tf(torus(.035, .008, 5, 14), .31, by + .255, -.925, PI / 2 + .12, 0, 0), S.rope, { v: .14 })); }
  A.done({ into: G });
  if (snow) { if (tarpY) { const cz = -.42; snowAt(G, snowCap(ctx, { w: .74, d: .74, t: .075, seed: seed + 3, round: .8, base: (x, z) => tarpY(x, z + cz) - (by + .47) }), 0, by + .47, cz); snowAt(G, snowCap(ctx, { w: .34, d: .6, t: .06, seed: seed + 5, round: .35 }), .03, by + .575, .45, 0, PI / 2 - .12, 0); }
    else snowAt(G, snowCap(ctx, { w: .9, d: 2.0, t: .08, seed: seed + 3, round: .2 }), 0, by + .005, -.17);
    for (const s of [-1, 1]) { snowAt(G, snowBlob(ctx, .075, .035, .16, seed + 6 + s), s * rx, .035 + .46 * (1 - cos(1.25)) + .03, 1.0 + .46 * sin(1.25) - .03, -.5); snowAt(G, snowBlob(ctx, .06, .03, 1.5, seed + 9 + s), s * .575, bedY + .285, -.17); } }
  return { group: G, bed: anchor(G, 'bed', 0, by, 0) };
}

// ── CAMPFIRE ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
function flameMesh(ctx, r, h, seed, k = 1) {
  const g = lathe([[r * .55, 0], [r, h * .12], [r * .92, h * .3], [r * .6, h * .6], [r * .28, h * .85], [0, h]], 14);
  const m = additive(new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uTime: ctx.U.time, uSeed: { value: seed }, uK: { value: k }, uS: { value: new THREE.Vector2(r, h) } },
    vertexShader: `uniform float uTime, uSeed; uniform vec2 uS; varying float vH; varying vec3 vN, vV;
      void main(){ vH = uv.y; vec3 p = position; float w = vH * vH, t = uTime;
        p.x += w * uS.x * (.75 * sin(t * 9.1 + p.y / uS.y * 5. + uSeed) + .4 * sin(t * 17.3 + p.y / uS.y * 11. + uSeed * 2.3));
        p.z += w * uS.x * (.7 * cos(t * 7.7 + p.y / uS.y * 6. + uSeed * 1.7) + .4 * sin(t * 14.1 + p.y / uS.y * 9. + uSeed * .7));
        p.y *= 1. + .14 * sin(t * 11.3 + uSeed * 3.1) + .08 * sin(t * 23.1 + uSeed);
        vec4 mv = modelViewMatrix * vec4(p, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uK; varying float vH; varying vec3 vN, vV;
      void main(){ float rim = pow(abs(dot(normalize(vN), normalize(vV))), 1.6); vec3 c = mix(vec3(7., 4.6, 1.7), vec3(5., 1.5, .2), smoothstep(.05, .6, vH)); c = mix(c, vec3(2.4, .3, .04), smoothstep(.55, 1., vH));
        float a = (.25 + .75 * rim) * (1. - smoothstep(.5, 1., vH)) * uK; gl_FragColor = vec4(c, a * .55); }` }));
  const f = new THREE.Mesh(g, m); f.name = 'flame'; f.renderOrder = 4; f.frustumCulled = false; return f;
}
export function campfire(ctx, { I = 9, lit = 1, seed = 1 } = {}) {
  const A = asm('campfire'), G = new THREE.Group(), R = rng(seed * 61 + 7); G.name = 'campfire';
  A.add('matte', fin(organic(lathe(Array.from({ length: 9 }, (_, i) => { const u = 1 - i / 8; return [.5 * u, .028 * (1 - u * u) - .012 * sst(.8, 1, u)]; }), 30), v => { v.y += .012 * (fbm(v.x * 9 + 1, v.z * 9 + 4, 3) - .5); }), S.ash, { v: .2, f: 14, mod: (x, y, z, q) => q.multiplyScalar(.45 + .7 * sst(.12, .46, hypot(x, z))) }));   // melted ring with ash
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3 * R(), ro = .34 + .06 * R(), len = .5 + .1 * R(), r0 = .05 + .018 * R(), p0 = V3(ro * cos(a), r0 * .7, ro * sin(a)), p1 = V3(.05 * cos(a + 2), .2 + .06 * R(), .05 * sin(a + 2)), d = p1.clone().sub(p0).normalize(), mid = p0.clone().addScaledVector(d, len / 2);
    const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d), M = new THREE.Matrix4().compose(mid, q, V3(1, 1, 1));
    const lg = organic(cyl(r0 * .92, r0, len, 12, true), v => .006 * (fbm(v.x * 40 + i, v.y * 9 + v.z * 40, 2) - .5));
    A.add('matte', fin(lg, S.bark, { v: .18, f: 16, seed: i, mod: (x, y, z, c) => c.lerp(new THREE.Color(S.char), .85 * sst(len * .05, len * .42, y)) }).applyMatrix4(M));
    for (const e of [-1, 1]) A.add('matte', fin(tf(new THREE.CircleGeometry(r0 * (e > 0 ? .92 : 1), 12), 0, e * len / 2, 0, -e * PI / 2), e > 0 ? S.char : S.logEnd, { v: .1, f: 80, mod: (x, y, z, c) => c.multiplyScalar(.82 + .3 * (.5 + .5 * sin(hypot(x, z) * 520))) }).applyMatrix4(M)); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + .2 * R(), ro = .5 + .05 * R(), s = .05 + .035 * R(); A.add('matte', fin(tf(organic(new THREE.IcosahedronGeometry(1, 2), v => { const k = 1 + .3 * (fbm(v.x * 1.7 + i * 3, v.y * 1.7 + v.z, 2) - .5) * 2; v.set(v.x * k, v.y * k * .7, v.z * k); }), ro * cos(a), s * .35, ro * sin(a), 0, R() * 6, 0, s), S.stone, { v: .14, f: 20, seed: i })); }   // stones around
  // tripod with a hook and a kettle
  const ap = [0, 1.32, 0], legs = [.4, 2.5, 4.6].map(a => [.62 * cos(a), 0, .62 * sin(a)]);
  for (const [i, f] of legs.entries()) { const top = [ap[0] - f[0] * .1, ap[1] + .14, ap[2] - f[2] * .1]; A.add('wood', wood(tube([f, [(f[0] + top[0]) / 2 + .01, (f[1] + top[1]) / 2, (f[2] + top[2]) / 2], top], u => .021 - .005 * u, { n: 10, rs: 8 }), S.bark, 'y', { seed: i + 3, v: .16 })); }
  A.add('matte', fin(tf(cyl(.036, .036, .05, 10), ap[0], ap[1] + .005, ap[2]), S.rope, { v: .2, f: 90 }));
  const ky = .56; A.add('iron', fin(tube([[0, ap[1] - .02, 0], [0, ky + .27, 0]], .003, { n: 2, rs: 5 }), C.steelD, { v: .1 }), fin(tube([[0, ky + .27, 0], [.012, ky + .245, 0], [.0, ky + .225, 0]], .004, { n: 8, rs: 5 }), C.steelD, { v: .1 }));
  const ko = { v: .12, f: 16, wear: { c: '#3a3a40', k: .6, f: 20 } };
  A.add('iron', fin(lathe([[0, 0], [.07, 0], [.092, .012], [.108, .05], [.108, .085], [.092, .125], [.066, .145], [.058, .148]], 26), S.kettle, ko).translate(0, ky, 0), fin(lathe([[.060, 0], [.064, .006], [.05, .018], [.02, .026], [.012, .04], [.016, .05], [0, .054]], 20), S.kettle, ko).translate(0, ky + .146, 0));
  A.add('iron', fin(tube([[.098, ky + .06, 0], [.14, ky + .09, 0], [.165, ky + .135, 0], [.185, ky + .15, 0]], u => .017 - .007 * u, { n: 12, rs: 8 }), S.kettle, ko), fin(tube([[-.085, ky + .13, 0], [-.08, ky + .2, 0], [0, ky + .235, 0], [.08, ky + .2, 0], [.085, ky + .13, 0]], .005, { n: 18, rs: 6 }), S.kettle, ko));
  A.done({ into: G });
  const em = new THREE.MeshBasicMaterial({ vertexColors: true }), eg = []; for (let i = 0; i < 12; i++) { const a = R() * TAU, ro = .16 * sqrt(R()), s = .025 + .03 * R(); eg.push(fin(tf(new THREE.IcosahedronGeometry(1, 1), ro * cos(a), .03 + .05 * R(), ro * sin(a), R(), R() * 6, 0, [s, s * .6, s]), '#ffffff', { v: 0, mod: (x, y, z, q) => { const k = .5 + R() * .5; q.setRGB(5 * k, 1.4 * k * k, .22 * k); } })); }
  const embers = new THREE.Mesh(mergeGeometries(eg, false), em); embers.name = 'campfire:embers'; G.add(embers);
  const flames = [flameMesh(ctx, .13, .5, seed, 1), flameMesh(ctx, .09, .38, seed + 3.1, .9), flameMesh(ctx, .075, .32, seed + 6.7, .9)]; flames[0].position.set(0, .06, 0); flames[1].position.set(.08, .05, .05); flames[2].position.set(-.07, .05, -.06); flames.forEach(f => G.add(f));
  const light = new THREE.PointLight(new THREE.Color(1, .52, .22), I, 0, 2); light.position.set(0, .34, 0); G.add(light);
  const hl = halo(1.3, .34, [1, .5, .2]); hl.position.set(0, .28, 0); G.add(hl);
  const set = (k, fl = 1) => { light.intensity = I * k * fl; em.color.setScalar(max(.03, k * fl)); hl.material.opacity = .34 * min(k, 1.3) * fl; flames.forEach(f => { f.visible = k > .02; f.material.uniforms.uK.value = min(k, 1.2); }); };
  set(lit);
  return { group: G, light, flames, embers, set, smoke: anchor(G, 'smoke', 0, .6, 0), update(t, k = lit) { set(k, 1 + .1 * sin(t * 10.3 + seed) + .07 * sin(t * 23.7 + 1.3) + .06 * sin(t * 5.9 + 2.1)); } };
}

// ── FALLEN SOLDIER'S MARKER: RIFLE WITH A HELMET ─────────────────────────────────────────────────────────────────────────────────────
// 91/30 rifle in its own frame: +Y = from the muzzle (y = 0) to the butt plate (y = 1.23), +Z = top of the rifle (sights), +X = right side (bolt handle). Bayonet below the muzzle down to y = −.43.
const STK = [[.09, -.010, .030, .036], [.2, -.012, .034, .042], [.5, -.014, .038, .046], [.64, -.019, .042, .056], [.80, -.023, .042, .060], [.87, -.027, .036, .048], [.95, -.040, .038, .062], [1.05, -.062, .042, .095], [1.15, -.077, .044, .118], [1.228, -.083, .044, .124]];   // [s, centre in Z, width, height]
const stk = s => { let i = 0; while (i < STK.length - 2 && s > STK[i + 1][0]) i++; const a = STK[i], b = STK[i + 1], u = clamp((s - a[0]) / (b[0] - a[0])), k = u * u * (3 - 2 * u); return [lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(a[3], b[3], k)]; };
const HEL = [[.153, 0], [.149, .010], [.132, .030], [.124, .056], [.117, .088], [.100, .122], [.072, .147], [.036, .160], [0, .164]];   // SSh-36 helmet: profile [r, y] from the rim to the crown
const helShape = v => { const a = atan2(v.x, v.z), sk = 1 - sst(.0, .05, v.y), fr = max(cos(a), 0), sd = pow(abs(sin(a)), 2), bk = max(-cos(a), 0); v.x *= .9 * (1 + .10 * sk * sd); v.z *= 1.1 * (1 + .16 * sk * fr * fr + .06 * sk * bk); v.y += sk * (.012 * fr * fr - .016 * sd - .006 * bk); };
const helY = r => { for (let i = 0; i < HEL.length - 1; i++) if (r <= HEL[i][0] && r >= HEL[i + 1][0]) return lerp(HEL[i][1], HEL[i + 1][1], (HEL[i][0] - r) / (HEL[i][0] - HEL[i + 1][0] || 1)); return 0; };   // height of the helmet surface at radius r
function rifleParts(lo = false) { const B0 = rifleParts0(lo), B = asm(); return B.put(B0, new THREE.Matrix4().makeScale(lo ? 1.55 : 1.28, 1, lo ? 1.55 : 1.28)); }   // chunkier cross-section (the length stays)
function rifleParts0(lo = false) {
  const B = asm(), n = lo ? 6 : 14, st = lo ? [.09, .3, .64, .86, .95, 1.08, 1.228] : Array.from({ length: 30 }, (_, i) => lerp(.09, 1.228, pow(i / 29, .9)));
  const rings = st.map(s => { const [cz, w, h] = stk(s); return Array.from({ length: n }, (_, i) => { const a = i / n * TAU, c = cos(a), d = sin(a); return [w / 2 * Math.sign(c) * pow(abs(c), .75), s, cz + h / 2 * Math.sign(d) * pow(abs(d), .8)]; }); });
  const wo = { v: .14, f: 7, k: 3.2, mod: (x, y, z, q) => q.multiplyScalar(1 - .2 * sst(.6, .68, fbm(x * 60, y * 5 + z * 40, 2))) };
  B.add(lo ? 'paint' : 'wood', lo ? fin(loft(rings), S.stock, { v: .12, f: 6 }) : wood(loft(rings), S.stock, 'y', wo));
  if (lo) { B.add('paint', fin(tf(cyl(.0105, .0105, .66, 5), 0, .33, .006), C.steelD, { v: .08 }), fin(tf(bx(.022, .22, .03), 0, .75, .012), C.steelD, { v: .08 }), fin(tf(bx(.02, .075, .05), 0, .70, -.06), C.steelD, { v: .08 }), fin(tf(bx(.05, .018, .018), .03, .84, .012), C.steelL, { v: .08 }), fin(tf(bx(.004, .62, .026), -.03, .74, -.055, 0, 0, .02), S.canvasD, { v: .1 }));
    return B; }
  B.add('wood', wood(loft(Array.from({ length: 8 }, (_, j) => { const s = lerp(.2, .57, j / 7); return Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI; return [.0165 * cos(a) * (1 + .0), s, .006 + .0185 * sin(a)]; }).concat([[-.0165, s, .003], [.0165, s, .003]]); })), S.stockD, 'y', wo));   // upper hand guard
  const st2 = { v: .1, f: 30, wear: { c: C.steelL, k: .35, f: 60 } };
  B.add('iron', fin(tube([[0, 0, .006], [0, .5, .006], [0, .66, .008]], u => .0086 + .006 * u, { n: 8, rs: 10 }), C.steelD, st2));                                                                    // barrel
  B.add('iron', fin(tf(cyl(.0122, .0122, .012, 10), 0, .028, .006), C.steelD, st2), fin(tf(torus(.0085, .0022, 5, 12), 0, .028, .026, PI / 2), C.steelD, st2), fin(tf(bx(.003, .014, .012), 0, .028, .019), C.steelD, st2));   // hooded front sight
  for (const s of [.10, .2, .47]) { const [cz, w, h] = stk(s); B.add('iron', fin(tf(box(w + .007, .016, h + .022, .008), 0, s, cz + .009), C.steelD, st2)); }                                           // barrel bands
  B.add('iron', fin(tf(box(.018, .045, .014, .003), 0, .60, .028), C.steelD, st2), fin(tf(cyl(.0172, .0172, .21, 12), 0, .75, .010), C.steelD, st2), fin(tf(cyl(.0105, .0105, .10, 10), 0, .86, .012), C.steelL, st2), fin(tf(cyl(.013, .013, .016, 10), 0, .915, .012), C.steelD, st2));   // rear sight, receiver, bolt, cocking piece
  B.add('iron', fin(tube([[.012, .845, .012], [.05, .845, .012], [.066, .842, .006]], .0058, { n: 6, rs: 7 }), C.steelL, st2), fin(tf(sph(.0115, 10, 8), .072, .841, .004), C.steelL, st2));              // bolt handle
  B.add('iron', fin(tf(box(.019, .082, .05, .005), 0, .70, -.066), C.steelD, st2), fin(tube([[0, .742, -.05], [0, .775, -.085], [0, .82, -.082], [0, .838, -.052]], .0032, { n: 10, rs: 6 }), C.steelD, st2), fin(tf(bx(.003, .006, .022), 0, .80, -.058, .3), C.steelD, st2));   // magazine, trigger guard, trigger
  B.add('iron', fin(tf(box(.046, .006, .127, .003), 0, 1.231, -.083), C.steelD, st2));                                                                                                                 // butt plate
  B.add('iron', fin(tube([[.014, .03, .006], [.016, -.02, .004]], .0075, { n: 2, rs: 8 }), C.steelD, st2), fin(tube([[.016, -.02, .004], [.012, -.2, .002], [.008, -.43, 0]], u => .0052 * (1 - .8 * u), { n: 6, rs: 4 }), C.steelL, st2));   // bayonet
  B.add('leather', fin(sweep(cr([[-.024, 1.07, -.066], [-.05, 1.0, -.07], [-.058, .7, -.05], [-.062, .42, -.035], [-.05, .30, -.03], [-.034, .3, -.022], [-.024, .37, -.014]], 40), () => rrect(.0035, .026, .0012, 1), { up: [0, 0, 1] }), S.canvasD, { v: .14, f: 40 }));   // sling
  for (const [x, y, z] of [[-.024, 1.07, -.066], [-.024, .37, -.014]]) B.add('leather', fin(tf(torus(.011, .0035, 5, 12), x, y, z, 0, PI / 2, 0), C.leatherD, { v: .1 }));
  return B;
}
function helmetParts(lo = false) {
  const B = asm(), hp = { v: .1, f: 8, wear: { c: S.helmetL, k: .55, t: .6, s: .1, f: 22 }, mod: (x, y, z, q) => q.multiplyScalar(1 - .25 * (1 - sst(0, .012, y))) };
  if (lo) { B.add('paint', fin(organic(lathe([HEL[0], HEL[2], HEL[4], HEL[5], HEL[6], HEL[8]], 14), helShape), S.helmet, { v: .1, f: 8 }));
    B.add('paint', fin(organic(lathe([[.092, .128], [.088, .156], [.05, .19], [0, .2]], 8), v => { v.x *= .92; v.z *= 1.08; v.y += .01 * sin(v.x * 30) ; }), '#e6e8ec', { v: .04 })); return B; }
  B.add('iron', fin(organic(lathe(HEL, 40), helShape), S.helmet, hp));
  B.add('paint', fin(organic(lathe(HEL.map(p => [max(p[0] - .004, 0), p[1] - (p[0] > .01 ? 0 : .004)]).reverse(), 32), helShape), '#2a2c26', { v: .1 }));                                              // inside
  B.add('iron', fin(tf(box(.014, .014, .075, .005), 0, .163, 0), S.helmet, hp), rivets([[.108, .07, .03], [-.108, .07, .03], [0, .07, -.132]], .0055, S.helmetL));                                       // ridge, rivets
  B.add('leather', fin(sweep(cr([[.118, .03, .0], [.126, -.04, .012], [.118, -.11, .02], [.112, -.15, .012]], 16), () => rrect(.004, .018, .0012, 1), { up: [0, 0, 1] }), C.leatherD, { v: .12 }), fin(tf(box(.008, .02, .024, .002), .118, -.105, .02), C.steelL, { v: .1 }));   // chin strap
  return B;
}
const M_HEL = (tilt = [.16, .5, -.1], k = 1.28) => M4(0, 1.17, -.076 * k, tilt[0], tilt[1], tilt[2], 1.1);   // helmet position on the butt (in the rifle frame, the butt inside the helmet)
export function marker(ctx, { snow = true, seed = 1, tilt = [-.07, .4, .1] } = {}) {
  const G = new THREE.Group(), Rf = new THREE.Group(), Hl = new THREE.Group(); G.name = 'marker'; Rf.name = 'marker:rifle'; Hl.name = 'marker:helmet';
  rifleParts().done({ into: Rf }); helmetParts().done({ into: Hl }); Rf.position.y = .10; Rf.add(Hl); M_HEL().decompose(Hl.position, Hl.quaternion, Hl.scale);
  const tip = new THREE.Group(); tip.rotation.set(tilt[0], tilt[1], tilt[2], 'YXZ'); tip.add(Rf); G.add(tip);
  if (snow) { snowAt(Hl, snowCap(ctx, { w: .15, d: .19, t: .03, seed, round: true, overhang: .008, sag: .004, base: (x, z) => helY(hypot(x / .9, z / 1.1)) - .164 }), 0, .164, 0); snowAt(G, snowMound(ctx, .17, .035, seed + 2), 0, 0, 0); }
  return { group: G, rifle: Rf, helmet: Hl };
}
// marker field: two InstancedMesh (rifle, helmet with snow) with colour in the vertices, no textures. Rows run across X, columns along X; small random offsets, tilts and turns.
// h(x, z) = ground height; skip(x, z) → true leaves a place out (tree, road); cast = cast shadows (only when the shadow map covers the field). Default area 98 × 82 m around the origin.
export function markerField(ctx, { area = FIELD, n = 500, h = FLAT, seed = 1, skip = null, cast = true } = {}) {
  const R = rng(seed * 101 + 9), W = area.x1 - area.x0, D = area.z1 - area.z0, dz = sqrt(W * D / (1.22 * n)), nr = max(1, round(W / (dz * 1.22))), nc = max(1, ceil(n / nr)), dx = W / nr, dzz = D / nc, pts = [];
  for (let r = 0; r < nr; r++) { const ph = R() * TAU, off = (R() - .5) * dzz * .5; for (let c = 0; c < nc; c++) { const z = area.z0 + (c + .5) * dzz + off * .25 + (R() - .5) * dzz * .12, x = area.x0 + (r + .5) * dx + .28 * sin(z * .07 + ph) + (R() - .5) * dx * .09; if (skip && skip(x, z)) continue; pts.push([x, z, R()]); } }
  while (pts.length > n) pts.splice(floor(R() * pts.length), 1);
  const mrg = B => { const l = []; for (const k in B.P) l.push(...B.P[k]); return mergeGeometries(l, false); }, gr = mrg(rifleParts(true)), gh = mrg(helmetParts(true));
  const mat = MAT('paint'), mh = MAT('paint2') ; mh.side = THREE.DoubleSide;
  const rifles = new THREE.InstancedMesh(gr, mat, pts.length), helmets = new THREE.InstancedMesh(gh, mh, pts.length), G = new THREE.Group(), o = new THREE.Object3D(), M = new THREE.Matrix4(), col = new THREE.Color(); G.name = 'markerField'; rifles.name = 'markerField:rifles'; helmets.name = 'markerField:helmets';
  pts.forEach(([x, z, q], i) => { const y = h(x, z), t1 = (R() - .5) * .22, t2 = (R() - .5) * .22, sc = .95 + .1 * R(); o.position.set(x, y + .10 - .05 * R(), z); o.rotation.set(t1, R() * TAU, t2, 'YXZ'); o.scale.setScalar(sc); o.updateMatrix(); rifles.setMatrixAt(i, o.matrix);
    M.copy(o.matrix).multiply(M_HEL([.1 + (R() - .5) * .3, R() * TAU, (R() - .5) * .3], 1.55)); helmets.setMatrixAt(i, M); const k = .82 + .3 * R(); rifles.setColorAt(i, col.setRGB(k, k * (.96 + .08 * R()), k * (.94 + .1 * R()))); const g = .85 + .25 * R(); helmets.setColorAt(i, col.setRGB(g * (.95 + .1 * R()), g, g * (.92 + .12 * R()))); pts[i] = [x, y, z]; });
  for (const m of [rifles, helmets]) { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); m.computeBoundingBox(); G.add(m); }
  return { group: G, rifles, helmets, pts, count: pts.length };
}

// ── SIGNPOST ───────────────────────────────────────────────────────────────────────────────────────────────────────────
export function signpost(ctx, { snow = true, seed = 1, h = 2.25 } = {}) {
  const A = asm('signpost'), wo = (s, o = {}) => ({ seed: seed + s, v: .14, f: 4, wear: { c: '#9b9184', k: .5, t: .5, s: .2, f: 6 }, ...o });
  A.add('wood', tf(wood(box(.105, h + .25, .105, .012), C.plankD, 'y', wo(1)), 0, h / 2 - .125, 0, .02, .2, -.03));
  const arrow = (len, hh) => extrude([[-len * .48, -hh / 2], [len * .30, -hh / 2 - .005], [len * .52, 0], [len * .30, hh / 2 + .005], [-len * .48, hh / 2], [-len * .44, hh * .16], [-len * .485, 0], [-len * .44, -hh * .2]], null, .026, .004);
  A.add('wood', tf(wood(arrow(.92, .2), C.plank, 'x', wo(2)), .12, h - .30, .056, 0, 0, .05), tf(wood(arrow(.84, .19), C.plank, 'x', wo(5, { k: 2 })), -.1, h - .62, .056, 0, PI, -.04).translate(0, 0, .03));
  A.add('iron', rivets([[.03, h - .26, .09], [-.02, h - .33, .09], [.03, h - .58, .09], [-.02, h - .66, .09]], .007, C.steelD));
  const G = A.done();
  if (snow) { snowAt(G, snowBlob(ctx, .15, .07, .15, seed), .004, h - .012, .0); snowAt(G, snowBlob(ctx, .74, .05, .075, seed + 1), .1, h - .195, .07, 0, 0, .05); snowAt(G, snowBlob(ctx, .66, .045, .075, seed + 2), -.1, h - .52, .07, 0, 0, .04); snowAt(G, snowMound(ctx, .26, .09, seed + 3), 0, 0, 0); }
  return { group: G };
}

// ── TELEGRAPH POLES ────────────────────────────────────────────────────────────────────────────────────────────────────
const PINX = [-.64, -.26, .26, .64];
function polePartsT(h, seed = 1) {
  const B = asm(), ya = h - .42, wo = (s, o = {}) => ({ seed: seed + s, v: .15, f: 3, wear: { c: '#8d8478', k: .45, t: .5, s: .2, f: 5 }, ...o });
  B.add('wood', wood(tube([[0, -.3, 0], [.012, h * .5, .006], [0, h, 0]], u => .112 - .04 * u, { n: 12, rs: 12 }), S.pole, 'y', wo(1)));
  B.add('wood', tf(wood(box(1.5, .095, .1, .012), S.pole, 'x', wo(2)), 0, ya, .13));
  for (const s of [-1, 1]) B.add('iron', fin(tf(box(.62, .028, .008, .003), s * .27, ya - .26, .105, 0, 0, s * .95), C.steelD, { v: .12, wear: { c: C.rust, k: .5, f: 30 } }));
  B.add('iron', rivets([[0, ya, .185], [.5, ya - .02, .185], [-.5, ya - .02, .185], [0, ya - .49, .112]], .012, C.steelD));
  for (const x of PINX) { B.add('iron', fin(tf(cyl(.009, .009, .11, 6), x, ya + .095, .13), C.steelD, { v: .1 })); B.add('enamel', fin(lathe([[.013, 0], [.03, .005], [.033, .022], [.025, .031], [.031, .042], [.031, .056], [.023, .071], [.011, .08], [0, .082]], 12), S.porcelain, { v: .06 }).translate(x, ya + .1, .13)); }
  return { B, pins: PINX.map(x => V3(x, ya + .136, .13)), ya };
}
export function telegraphPole(ctx, { h = 7, snow = true, seed = 1 } = {}) {
  const p = polePartsT(h, seed), G = p.B.done(); G.name = 'telegraphPole';
  if (snow) { snowAt(G, snowBlob(ctx, .17, .08, .17, seed), 0, h - .01, 0); snowAt(G, snowBlob(ctx, 1.42, .06, .12, seed + 1), 0, p.ya + .045, .13); snowAt(G, snowMound(ctx, .34, .12, seed + 2), 0, 0, 0); }
  return { group: G, pins: p.pins, h };
}
// line of poles: pts = [[x, z], …] in world space; the cross arm is perpendicular to the line; wires = thin tubes sagging sag × span
export function poles(ctx, { pts, h = 7, ground = FLAT, sag = .028, snow = true, seed = 1 } = {}) {
  const G = new THREE.Group(), p = polePartsT(h, seed), l = []; G.name = 'poles'; for (const k in p.B.P) l.push(...p.B.P[k]);
  const geo = mergeGeometries(l, false), im = new THREE.InstancedMesh(geo, MAT('paint'), pts.length), o = new THREE.Object3D(), R = rng(seed * 7 + 2), Ms = [];
  pts.forEach(([x, z], i) => { const a = pts[max(i - 1, 0)], b = pts[min(i + 1, pts.length - 1)]; o.position.set(x, ground(x, z), z); o.rotation.set((R() - .5) * .04, atan2(b[0] - a[0], b[1] - a[1]), (R() - .5) * .04, 'YXZ'); o.updateMatrix(); im.setMatrixAt(i, o.matrix); Ms.push(o.matrix.clone()); });
  im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'poles:poles'; G.add(im);
  const wl = []; for (let i = 0; i < pts.length - 1; i++) for (const pin of p.pins) { const a = pin.clone().applyMatrix4(Ms[i]), b = pin.clone().applyMatrix4(Ms[i + 1]), sp = a.distanceTo(b), path = []; for (let j = 0; j <= 14; j++) { const u = j / 14; path.push([lerp(a.x, b.x, u), lerp(a.y, b.y, u) - sag * sp * 4 * u * (1 - u), lerp(a.z, b.z, u)]); }
    wl.push(fin(tube(path, .011, { raw: true, rs: 3, caps: 0 }), '#2b2d31', { v: 0 })); }
  let wires = null; if (wl.length) { wires = new THREE.Mesh(mergeGeometries(wl, false), MAT('paint')); wires.name = 'poles:wires'; wires.castShadow = false; G.add(wires); }
  if (snow) { const sg = mergeGeometries([snowBlob(ctx, .17, .08, .17, seed).geometry.clone().translate(0, h - .01, 0), snowBlob(ctx, 1.42, .06, .12, seed + 1).geometry.clone().translate(0, p.ya + .045, .13)], false), sm = new THREE.InstancedMesh(sg, snowMat(ctx), pts.length); Ms.forEach((m, i) => sm.setMatrixAt(i, m)); sm.computeBoundingSphere(); sm.name = 'poles:snow'; G.add(sm); }
  return { group: G, poles: im, wires, count: pts.length };
}

// ── BUILD AND DEMO ──────────────────────────────────────────────────────────────────────────────────────────────────────
const MAKERS = { fieldGun, shellCrate, sled, campfire, marker, markerField, signpost, telegraphPole, poles };
export function build(ctx, { item = 'fieldGun', ...o } = {}) { const f = MAKERS[item]; if (!f) throw new Error('props/soviet_kit: unknown item ' + item); return f(ctx, o); }
// ?m=props/soviet_kit: world/showcase.js, the field gun on a snow ground (pack state 'day'; the hero character beside it for scale); the other pieces show only in their own views.
//   t = 0–3 sheet angles · 4–6 light strip (yard, grey, moon) ·
//   7–10 before/after views (the cameras of the source demo): 7 gun alone, three-quarter from the front right and 8 from the rear left (studio; render with &st=studio, which builds the studio,
//        otherwise the pack state 'day') · 9 the battery (gun, open shell crate, loaded sled, campfire) in winter_day · 10 the same from behind the gun in winter_gold back light ·
//   11 loaded sled (winter_day) · 12 open and closed shell crates by the campfire at night (winter_night) · 13 marker close-up (winter_gold) · 14 signpost and telegraph pole (winter_day) ·
//   15 a field of 120 markers and a line of poles at dusk (winter_dusk) · 16 breech and sight of the gun from behind (day).
// Studio grade: a light state without `post` keeps the grade of the view before it, so the demo puts back the stage grade with the studio settings of world/studio.js whenever a studio
//   view starts (studioGrade, as in props/rifle.js; the merge should move this into showcase.js).
function studioGrade(ctx, size) {
  const P = ctx.post.P, P0 = {}; for (const k in P) P0[k] = P[k] && P[k].clone ? P[k].clone() : P[k];
  return () => { for (const k in P0) { if (typeof P0[k] === 'number') P[k] = P0[k]; else if (P0[k] && P0[k].copy && P[k] && P[k].copy) P[k].copy(P0[k]); }
    Object.assign(P, { aoRad: size * .16, aoStr: .85, fogDen: 0, bloom: .12 }); P.sunDir.copy(ctx.sunDir); ctx.U.expo.value = P.expo; };
}
export async function demo(ctx) {
  const { scene, Q } = ctx, { showcase } = await import('../world/showcase.js'); await import('../world/states_winter.js');
  const STU = Q.get('st') === 'studio' ? 'studio' : 'day';
  const gun = fieldGun(ctx), crateO = shellCrate(ctx, { open: true }), crateC = shellCrate(ctx, { open: false }), sl = sled(ctx, { load: true }), fire = campfire(ctx), mk = marker(ctx), sign = signpost(ctx), tp = telegraphPole(ctx, { h: 7 });
  const field = markerField(ctx, { area: { x0: -12, x1: 12, z0: -22, z1: -2 }, n: 120, seed: 7 }), line = poles(ctx, { pts: [-30, -15, 0, 15, 30].map(x => [x, -26]), h: 7 });
  const all = [gun, crateO, crateC, sl, fire, mk, sign, tp, field, line], root = new THREE.Group(); root.name = 'sovietKitDemo'; for (const a of all) root.add(a.group); scene.add(root);
  const at = (a, x, z, ry = 0) => { a.group.visible = true; a.group.position.set(x, 0, z); a.group.rotation.set(0, ry, 0); };
  const rest = () => { for (const a of all) a.group.visible = false; at(gun, 0, 0); };
  rest(); root.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(gun.group), zParam = box.getSize(V3()), regrade = studioGrade(ctx, Math.max(.3, Math.max(zParam.x, zParam.y, zParam.z) * .5));
  // the battery as in the source world (positions relative to the gun at the origin, turned −.425 rad)
  const battery = () => { at(gun, 0, 0, -.425); at(crateO, 1.6, -1.4, -.9); at(sl, 5.5, -3.5, 1.2); at(fire, 3.8, 2.6); };
  const one = (s, ty, alt) => { const d = s * 2.5, az = alt ? -2.3 : .62, el = alt ? .5 : .36; return { pos: [d * sin(az) * cos(el), ty + d * sin(el), d * cos(az) * cos(el)], look: [0, ty, 0], fov: 36 }; };
  const views = [
    { ...one(3.6, .7, false), state: STU },                                                                                        //  7 BA: gun alone, front right
    { ...one(3.6, .7, true), state: STU },                                                                                         //  8 BA: gun alone, rear left
    { pos: [-6, 1.55, 2.25], look: [-.3, .62, .1], fov: 44, state: 'winter_day', set: battery, shadow: { cx: 2, cz: 0, half: 10, dist: 110 } },    //  9 BA: battery, winter day
    { pos: [-.4, 1.4, -5.9], look: [0, .62, 0], fov: 46, state: 'winter_gold', set: battery, shadow: { cx: 2, cz: 0, half: 10, dist: 110 } },      // 10 BA: battery, gold back light
    { ...one(3.4, .5, false), state: 'winter_day', set() { gun.group.visible = false; at(sl, 0, 0); } },                                          // 11 loaded sled
    { pos: [3.2, 1.8, 3.6], look: [-.1, .3, -.5], fov: 42, state: 'winter_night', set() { gun.group.visible = false; at(fire, 0, 0); at(crateO, -1.1, -.6, .35); at(crateC, .9, -1.1, -.4); } },   // 12 crates by the fire
    { pos: [1.4, 1.2, 2.4], look: [0, .75, 0], fov: 38, state: 'winter_gold', set() { gun.group.visible = false; at(mk, 0, 0, .4); } },          // 13 marker
    { pos: [4.5, 2.2, 9.5], look: [.2, 3.0, -.8], fov: 46, state: 'winter_day', set() { gun.group.visible = false; at(sign, -.9, 0, -.3); at(tp, 1.2, -1.6, .3); } },   // 14 signpost and pole
    { pos: [0, 3.2, 9], look: [0, .5, -12], fov: 46, state: 'winter_dusk', set() { gun.group.visible = false; field.group.visible = line.group.visible = true; }, shadow: { cx: 0, cz: -12, half: 22, dist: 120 } },   // 15 marker field
    { pos: [-1.5, 1.6, -2.8], look: [0, .9, -.3], fov: 34, state: 'day' },                                                           // 16 breech
  ];
  const sc = await showcase(ctx, root, { state: 'day', ground: '#e8edf2', box, fit: .85, views, onView: (i, v) => { rest(); if (v.state === 'studio') regrade(); } });
  const up = sc.update; sc.update = t => { up(t); fire.update(t); };
  return sc;
}
