// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_line.js: the HILL LINE, a single-track railway over five artificial humps on flat valley land (each hump 180 m long, rising 12 m, with a 40 m flat
// crest for a station), with ballast, sleepers, rails, mown embankment sides, meadows, hedges, trees, telegraph poles, and the big valley world around it
// (sets/hill_valley.js: fields, river, hills, mountains up to 3.5 km). It is the stage of a race between two goods trains: the hill train climbs each hump and
// rolls down the other side, a rival runs on a flat track beside it (sets/hill_town.js). Seasons and weather are options (autumn colours, drizzle, wet, leaves).
// Units: metres, Y up. LOCAL coordinates (the group; world = o.origin + rotation o.rot about Y): the track runs along +X from 0 to 900 at z = 0 (single track),
//   trains climb toward +X. Camera corridor: on the +Z side nothing stands within 9 m of the track except low grass; nothing stands closer than 3.2 m to the track axis.
//   CRESTS = x of the crest centres [90, 270, 450, 630, 810]; HUMP = { rise, flat (half length of the flat crest), run (length of a slope), ramp (rounding) }.
// Pure functions (local): trackY(x) = rail-head height, slope(x) = dy/dx, groundY(x, z) = terrain height, GRADES = the steepest grades.
// build(ctx, o) -> { group, sky, origin, rot, trackY, slope, groundY, toWorld(x, y, z) -> Vector3 (world), at(x, track = 0, dy = 0) -> Vector3 on the rail head (world),
//   frame(x) -> { position (world), rotationZ (pitch), rotationY (= o.rot) }  (place a vehicle: obj.position.copy(f.position); obj.rotation.set(0, f.rotationY, f.rotationZ)),
//   set({ autumn, rain, wet, leaves }) (0-1 each), state(name) (light state + matching sky preset + haze colours), shadowAt(x, { half, z }) (call after state),
//   cams (named world cameras: drone, high, crest, meadow, slope, town, back), mats (track materials), stats }
// Options: origin = [0, 0, 3000] (default, far from the depot at the world origin), rot = 0, preset = 'hill_day' (sky preset of world/skies.js), sky = a ready sky object.
// Light: pack states 'hill' (sunny morning, default), 'hillrace', 'hillaft', 'hillgold' (golden hour), 'summer', 'grey', 'drizzle'; state(name) picks the sky preset
//   (hill_day for the hill* states, hill_golden for hillgold, clear_summer, overcast, drizzle) and bakes its environment light once.
//   World size: ctx.setRange(.2, 4000) is required (else post treats everything beyond 2.7 km as sky: no haze on the far mountains). The sky dome follows the camera.
// The stations, slope dressing and meadows are separate modules that add themselves to line.group: sets/hill_station.js, hill_dress.js, hill_meadow.js; the flat
//   rival track, the town and the fairground: sets/hill_town.js. Demo with all of them: ?m=sets/hill_line_demo.
// Example: const line = await (await import('./hill_line.js')).build(ctx); ctx.setRange(.2, 4000); line.state('hill'); line.shadowAt(270, { half: 80 });
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as L from '../core/layout.js';
import { canvasTex } from '../core/util.js';
import * as LAND from './hill_valley.js';
const { G, rng, fbm, vnoise, hash2, sst, rgb, mul } = M;
const C = h => new THREE.Color(h);

export const ORIGIN = new THREE.Vector3(0, 0, 3000);

// ── long profile: grade = sum of trapezoids [a, b, g, r] (grade g from a to b, smoothstep ramps of length r inside the span), height = its exact integral ──
const seg = (a, b, h, r) => [a, b, h / (b - a - r), r];
export const CRESTS = [90, 270, 450, 630, 810], HUMP = { rise: 12, flat: 18, run: 64, ramp: 26 };
const BUMPS = CRESTS.flatMap(c => [seg(c - HUMP.flat - HUMP.run, c - HUMP.flat, HUMP.rise, HUMP.ramp), seg(c + HUMP.flat, c + HUMP.flat + HUMP.run, -HUMP.rise, HUMP.ramp)]);
const S1 = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t), I1 = t => t <= 0 ? 0 : t >= 1 ? t - .5 : t * t * t * (1 - t / 2);
export const slope = x => { let s = 0; for (const [a, b, g, r] of BUMPS) s += g * (S1((x - a) / r) - S1((x - b + r) / r)); return s; };
const formY = x => { let y = 0; for (const [a, b, g, r] of BUMPS) y += g * r * (I1((x - a) / r) - I1((x - b + r) / r)); return y; };   // formation plane (under the ballast)
export const trackY = x => formY(x) + L.RAIL_TOP;
export const GRADES = BUMPS.filter(b => b[2] > 0).map(b => b[2]);             // steepest grade of each climb

// ── terrain: near the track it follows the formation, outside the corridor the embankment drops to the plain within about 19 m (steep mown side), then flat land
//   rising into the hills of the valley (hill_valley.js). w2 / w3 = weights of a bare slope / a forest cut inherited from the three-hill line: 0 on this line ──
const ZC = 0, ZP = 9, ZN = -3.4;                                                                        // track axis; edges of the free band (+Z camera corridor, -Z 3.4 m from the axis)
const w2 = x => 0, w3 = x => 0, wEnd = x => sst(-420, -480, x) + sst(1040, 1100, x);
function terrH(x, z, f = formY(x)) {
  const ke = wEnd(x), u = Math.max(z - ZP, ZN - z, 0) + 70 * ke; if (u <= 0) return f - .03;
  const n1 = fbm(x * .011 + 3.1, z * .011 + 7.3) - .5, n2 = fbm(x * .047 + 1.7, z * .047 + 2.2, 3) - .5;
  // flat land + artificial embankments: outside the track corridor the embankment falls to the plain within 19 m; the valley hills come from hill_valley.js
  return f * (1 - sst(2, 21, u)) + .8 * sst(140, 320, u) + LAND.landH(x, z) + n1 * 1.2 * sst(40, 110, u) + n2 * .35 * sst(1.5, 16, u);
}
export const groundY = (x, z) => terrH(x, z);
const FD = LAND.fieldData();
// tree probability (0-1): trees along hedges, on the river banks, copses on the meadows and a few solitary trees; nothing in the band of the flat track and the town
function woods(x, z) {
  if ((z > 11 && z < 56) || (z < -9 && z > -30) || (x > 56 && x < 744 && z < -9 && z > -138) || (z > 40 && z < 112 && Math.abs(x - CRESTS[1]) < 75)) return 0;   // + the camera meadow under crest 2
  const u = Math.max(z - ZP, ZN - z, 0) + 70 * wEnd(x); if (u < 3 || Math.abs(z) < 8 || Math.abs(z - 34) < 6) return 0;   // nothing grows on the track axes or beyond the end of the model
  const F = LAND.fieldAt(FD, x, z), dr = Math.abs(z - LAND.riverZ(x)); if (dr < 9.5 || F.road < 5.5) return 0;
  const meadow = F.crop < 3 || F.crop === 6;
  return Math.max(meadow ? .01 : 0, .3 * sst(5.5, 1.5, F.hedge), .5 * sst(27, 13, dr), meadow ? .7 * sst(.6, .68, fbm(x * .012 + 11.3, z * .012 + 5.9, 3)) : 0) * (1 - sst(.7, .78, LAND.ell(x, z)));
}

// ── ballast: cellular stone texture as in the depot yard, baked once ──
const ballastTex = () => M.memo('hillBallast', () => { const pal = L.PAL.ballast.map(rgb), N = 64, t = M.bake(1024, (u, v) => { const x = u * N, y = v * N, xi = Math.floor(x), yi = Math.floor(y); let d1 = 9, d2 = 9, id = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ((xi + i) % N + N) % N, cy = ((yi + j) % N + N) % N, px = xi + i + .15 + .7 * hash2(cx, cy), py = yi + j + .15 + .7 * hash2(cx + 31, cy + 17), d = Math.hypot(x - px, y - py);
      if (d < d1) { d2 = d1; d1 = d; id = hash2(cx + 5, cy + 9); } else if (d < d2) d2 = d; }
    const edge = sst(0, .22, d2 - d1), tone = .78 + .4 * hash2(id * 91, id * 37), c = mul(pal[Math.floor(id * pal.length) % pal.length], tone * (.62 + .38 * edge) * (.9 + .2 * vnoise(x * 3, y * 3)));
    return [c[0], c[1], c[2], edge * (1 - d1 * .6), .9]; }, { strength: 5, rough: true });
  for (const k of ['map', 'normalMap', 'roughnessMap']) t[k].repeat.set(1 / 2.2, 1 / 2.2); return t; });

export async function build(ctx, o = {}) {
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'hill_line'; g.position.copy(o.origin ? new THREE.Vector3(...o.origin) : ORIGIN); g.rotation.y = o.rot || 0; ctx.scene.add(g); g.updateMatrixWorld(true);
  const TZ = [L.TRACK_Z[0]], BED = .13, TIE_TOP = .16, RT = L.RAIL_TOP, XA = -420, XB = 1040, CH = 150, stats = {};
  const uAut = { value: 0 }, uLeaves = { value: 0 }, uRain = { value: 0 }, uSunV = { value: new THREE.Vector3() }, uSunC = { value: new THREE.Color() };
  const mesh = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const geoOf = (pos, uv, idx) => { const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.setIndex(idx); ge.computeVertexNormals(); return ge; };
  const shareGeo = geo => { const n = new THREE.BufferGeometry(); for (const k in geo.attributes) n.setAttribute(k, geo.attributes[k]); n.setIndex(geo.index); return n; };
  // instances in chunks of length CH (culled outside the frame). Record: { x, c (colour), c2 (autumn colour -> aC2), q (leaf threshold -> aK), k }
  const inst = (geo, mat, list, fn, { per = 1, cast = true } = {}) => { const by = new Map(), d = new THREE.Object3D(), col = new THREE.Color(), out = [], has2 = list.length && list[0].c2, hasQ = list.length && list[0].q !== undefined;
    for (const t of list) { const k = Math.floor(t.x / CH); if (!by.has(k)) by.set(k, []); by.get(k).push(t); }
    for (const arr of by.values()) { const ge = has2 || hasQ ? shareGeo(geo) : geo, m = new THREE.InstancedMesh(ge, mat, arr.length * per), c2 = has2 ? new Float32Array(arr.length * per * 3) : null, q = hasQ ? new Float32Array(arr.length * per) : null; let k = 0;
      for (const t of arr) for (let j = 0; j < per; j++) { d.rotation.order = 'XYZ'; d.scale.set(1, 1, 1); fn(t, j, d); d.updateMatrix(); m.setMatrixAt(k, d.matrix); const s = j ? .9 + t.k * .25 : 1;
        if (t.c) { col.copy(t.c).multiplyScalar(s); m.setColorAt(k, col); } if (c2) { c2[k * 3] = t.c2.r * s; c2[k * 3 + 1] = t.c2.g * s; c2[k * 3 + 2] = t.c2.b * s; } if (q) q[k] = t.q; k++; }
      if (c2) ge.setAttribute('aC2', new THREE.InstancedBufferAttribute(c2, 3)); if (q) ge.setAttribute('aK', new THREE.InstancedBufferAttribute(q, 1));
      m.castShadow = cast; m.receiveShadow = true; m.instanceMatrix.needsUpdate = true; g.add(m); out.push(m); }
    return out; };
  // season: colour = mix of summer (vertex / instance colour) and autumn (aC2) by uAut
  const season = (m, key, extra) => { m.onBeforeCompile = s => { s.uniforms.uAut = uAut;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC2; varying vec3 vC2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC2 = aC2;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC2; uniform float uAut;').replace('#include <color_fragment>', 'diffuseColor.rgb *= mix(vColor.rgb, vC2, uAut);');
      if (extra) extra(s); }; m.customProgramCacheKey = () => 'hillline-' + key; return m; };

  // ── stations along X: dense in the grade roundings, sparse on straight grades ──
  const curved = x => BUMPS.some(([a, b, , r]) => (x > a - 4 && x < a + r + 1) || (x > b - r - 4 && x < b + 1));
  const ST = []; for (let x = XA; x < XB - .5; x += curved(x) ? 1 : 3) ST.push(x); ST.push(XB); const FY = ST.map(formY);
  // sweeps a profile [[z, y], ...] along the track (y above the formation). flat = every profile edge has its own vertices (sharp rail edges)
  const sweep = (prof, { flat = false, closed = false, y0 = 0 } = {}) => { const pos = [], uv = [], idx = [], n = ST.length, m = prof.length, E = closed ? m : m - 1;
    if (flat) for (let e = 0; e < E; e++) { const p = prof[e], q = prof[(e + 1) % m], b = pos.length / 3; for (let i = 0; i < n; i++) { const x = ST[i], y = FY[i] + y0; pos.push(x, y + p[1], p[0], x, y + q[1], q[0]); uv.push(x, p[0], x, q[0]); if (i) { const k = b + (i - 1) * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } } }
    else for (let i = 0; i < n; i++) { const x = ST[i], y = FY[i] + y0; for (let e = 0; e < m; e++) { pos.push(x, y + prof[e][1], prof[e][0]); uv.push(x, prof[e][0]); } if (i) for (let e = 0; e < m - 1; e++) { const k = (i - 1) * m + e; idx.push(k, k + m, k + 1, k + 1, k + m, k + m + 1); } }
    return geoOf(pos, uv, idx); };

  // ── ballast bed under the track ──
  const zA = TZ[0] + 2.35, zB = TZ[0] + 1.65, zC = TZ[0] - 1.65, zD = TZ[0] - 2.35, bedY = z => z > zB ? BED * (zA - z) / (zA - zB) : z < zC ? BED * (z - zD) / (zC - zD) : BED;
  const bt = ballastTex(), bm = new THREE.MeshStandardMaterial({ map: bt.map, normalMap: bt.normalMap, roughnessMap: bt.roughnessMap, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2), envMapIntensity: .8 });
  mesh(sweep([[zA + .4, -.07], [zB, BED], [zC, BED], [zD - .4, -.07]]), bm, false);

  // ── single stones: on the bed and scattered beside it ──
  const sm = new THREE.MeshStandardMaterial({ roughness: .86, metalness: 0, envMapIntensity: .9 });
  { const R = rng(71), pal = L.PAL.ballast.map(C), list = [], sg = new THREE.IcosahedronGeometry(1, 0); { const p = sg.attributes.position; for (let i = 0; i < p.count; i++) { const k = .8 + .4 * hash2(Math.round(p.getX(i) * 50), Math.round(p.getY(i) * 50 + p.getZ(i) * 91)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } }
    const sgm = (await import('three/addons/utils/BufferGeometryUtils.js')).mergeVertices(sg.deleteAttribute('uv').deleteAttribute('normal'), 1e-3); sgm.computeVertexNormals();
    for (let i = Math.round(940 * (zA - zD) * 20); i > 0; i--) list.push({ x: -20 + R() * 940, z: zD + R() * (zA - zD), s: .014 + R() * R() * .026, k: R(), c: pal[Math.floor(R() * pal.length)].clone().multiplyScalar(.75 + R() * .5) });
    for (let i = Math.round(940 * 24); i > 0; i--) { const far = R() < .78; list.push({ x: -20 + R() * 940, z: far ? zA + .1 + R() * R() * 3.4 : zD - .1 - R() * R() * .75, s: .012 + R() * R() * .04, k: R(), c: pal[Math.floor(R() * pal.length)].clone().multiplyScalar(.5 + R() * .45) }); }
    inst(sgm, sm, list, (t, j, d) => { d.position.set(t.x, formY(t.x) + Math.max(-.03, bedY(t.z)) + t.s * .3, t.z); d.rotation.set(t.k * 6.3, t.k * 37, t.k * 91); d.scale.set(t.s * (1 + t.k * .6), t.s * (.55 + t.k * .4), t.s * 1.2); }); stats.pebbles = list.length; }

  // ── sleepers (tilted with the grade) and tie plates ──
  const tieM = M.wood({ col: '#6a503a', boards: 1, tile: 1, worn: .35, seed: 3, gap: .002 }).clone(), railZ = []; for (const tz of TZ) for (const s of [-1, 1]) railZ.push(tz + s * (L.GAUGE / 2 + .036));
  const plM = M.iron(.6).clone();   // own material of the tie plates (a film can clip it together with the sleepers)
  { const R = rng(5), ties = [], plates = [], n = Math.floor((XB - XA) / .6);
    for (const tz of TZ) for (let i = 0; i < n; i++) { const x = XA + i * .6 + (R() - .5) * .03; ties.push({ x, z: tz + (R() - .5) * .06, r: (R() - .5) * .03, k: 0, c: new THREE.Color().setScalar(.72 + R() * .5) }); for (const s of [-1, 1]) plates.push({ x, z: tz + s * (L.GAUGE / 2 + .036), k: 0 }); }
    inst(G.boxUV(G.rbox(.235, .20, 2.6, .018, 1)), tieM, ties, (t, j, d) => { d.position.set(t.x, formY(t.x) + TIE_TOP - .10, t.z); d.rotation.set(0, t.r, Math.atan(slope(t.x))); });
    inst(new THREE.BoxGeometry(.19, .014, .26), plM, plates, (t, j, d) => { d.position.set(t.x, formY(t.x) + TIE_TOP + .007, t.z); d.rotation.set(0, 0, Math.atan(slope(t.x))); }); stats.ties = ties.length; }

  // ── rails: flat-bottom profile swept along the track; rusty web, polished head ──
  const rm = new THREE.MeshStandardMaterial({ color: C('#4a3024'), roughness: .62, metalness: .65, envMapIntensity: .9 }), hm = M.steel(.16).clone();
  { const hw = .036, bw = .07, web = .009, H = RT - TIE_TOP;
    const rg = sweep([[bw, 0], [bw, .012], [web, .03], [web, H - .04], [hw, H - .028], [hw, H - .004], [hw - .006, H], [-hw + .006, H], [-hw, H - .004], [-hw, H - .028], [-web, H - .04], [-web, .03], [-bw, .012], [-bw, 0]], { flat: true, y0: TIE_TOP });
    const tg = sweep([[hw - .009, H + .0012], [-hw + .009, H + .0012]], { y0: TIE_TOP });
    for (const z of railZ) { mesh(rg, rm).position.z = z; mesh(tg, hm, false).position.z = z; } }

  // ── terrain: one mesh with a variable step (dense near the track and on the banks, sparse in the distance), then the far polar mesh ──
  const detail = M.memo('hillGround', () => { const t = M.bake(512, (u, v) => { const n = M.pn(u, v, 9, 3), f = M.pn(u, v, 60, 7), k = .66 + n * .2 + f * .16; return [k, k, k, f, .95]; }, { strength: 2.2 }); for (const k of ['map', 'normalMap']) t[k].repeat.set(1 / 6, 1 / 6); return t; });
  const LU = LAND.uniforms(FD), terrMat = side => season(new THREE.MeshStandardMaterial({ vertexColors: true, map: detail.map, normalMap: detail.normalMap, normalScale: new THREE.Vector2(.6, .6), color: new THREE.Color(1.06, 1.06, 1.06), roughness: .96, metalness: 0, envMapIntensity: .6, side }), 'terr', s => LAND.hook(s, LU)), tm = terrMat(THREE.FrontSide);
  const KC = { gS: [C('#58902c'), C('#7aa838')], mown: [C('#4f8a2e'), C('#78a63e')], gA: [C('#94762a'), C('#c4a046'), C('#6c682e')], fS: [C('#335a28'), C('#487832')], fA: ['#27392c', '#8a2c18', '#b05a1c', '#c8952c', '#7a4a20'].map(C), rock: [C('#7c746a'), C('#59534c')], dirt: C('#5b4735'), cess: C('#665c52') }, tA = new THREE.Color(), tB = new THREE.Color();
  const tint = (x, z, st, cS, cA) => { const u = Math.max(z - ZP, ZN - z) + 70 * wEnd(x), pos = z > ZC, a2 = w2(x), a3 = w3(x);
    const n = fbm(x * .05 + 2.3, z * .05 + 8.1, 3), nb = fbm(x * .013 + 5, z * .013 + 1, 3), nf = Math.min(.999, Math.max(0, fbm(x * .019 + 40, z * .019 + 13, 3) * 2.4 - .7)) * 4, i = Math.floor(nf);
    cS.copy(KC.gS[0]).lerp(KC.gS[1], sst(.3, .7, n)); cA.copy(KC.gA[0]).lerp(KC.gA[1], sst(.3, .7, n)).lerp(KC.gA[2], sst(.5, .68, nb) * .7);
    const rk = Math.max(sst(.7, 1.15, st), a2 * (pos ? 1 : .4) * sst(.52, .64, nb) * sst(3, 14, u) * .8); if (rk > 0) { tA.copy(KC.rock[0]).lerp(KC.rock[1], sst(.35, .65, n)); cS.lerp(tA, rk); cA.lerp(tA, rk); }
    const mw = sst(1, 4, u) * sst(27, 20, u); if (mw > 0) { tA.copy(KC.mown[0]).lerp(KC.mown[1], sst(.3, .7, n)); cS.lerp(tA, mw); }   // mown embankment sides
    const ce = u <= 0 ? Math.max(sst(1.5, .4, Math.min(Math.abs(z - 2.6), Math.abs(z + 2.9))), a3 * .85) : a3 * sst(6, 1, u) * .8; if (ce > 0) { tA.copy(KC.cess).lerp(KC.dirt, a3); cS.lerp(tA, ce); cA.lerp(tA, ce); } };
  { const us = []; for (let u = 0; u < 7.3; u += .9) us.push(u); for (let u = 8.6; u < 28; u += 1.5) us.push(u); for (let u = 28.4, st = 1.8; u < 330; st *= 1.17, u += st) us.push(u);
    const zs = [...us.slice().reverse().map(u => ZN - u), -2.9, -2.35, -1.65, -.8, 0, .8, 1.65, 2.4, 3.4, 4.6, 6, 7.5, ...us.map(u => ZP + u)], xs = [];
    for (let x = XA; x < -60; x += 4) xs.push(x); for (let x = -60; x < 960; x += 2) xs.push(x); for (let x = 960; x <= XB; x += 4) xs.push(x);
    for (let x = XA, st = 4.6; x > -600;) { x -= st; st *= 1.17; xs.unshift(x); } for (let x = XB, st = 4.6; x < 1220;) { x += st; st *= 1.17; xs.push(x); }
    const NX = xs.length, NZ = zs.length, H = new Float32Array(NX * NZ), pos = new Float32Array(NX * NZ * 3), uv = new Float32Array(NX * NZ * 2), cs = new Float32Array(NX * NZ * 3), ca = new Float32Array(NX * NZ * 3), idx = [], cS = new THREE.Color(), cA = new THREE.Color();
    for (let i = 0; i < NX; i++) { const f = formY(xs[i]); for (let j = 0; j < NZ; j++) H[j * NX + i] = terrH(xs[i], zs[j], f); }
    for (let i = 0; i < NX; i++) for (let j = 0; j < NZ; j++) if (i === 0 || j === 0 || i === NX - 1 || j === NZ - 1) H[j * NX + i] -= 1.5;   // the edge of the near mesh sinks under the far terrain
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, i0 = Math.max(0, i - 1), i1 = Math.min(NX - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NZ - 1, j + 1);
      const st = Math.hypot((H[j * NX + i1] - H[j * NX + i0]) / (xs[i1] - xs[i0]), (H[j1 * NX + i] - H[j0 * NX + i]) / (zs[j1] - zs[j0]));
      pos[k * 3] = xs[i]; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = zs[j]; uv[k * 2] = xs[i]; uv[k * 2 + 1] = zs[j]; tint(xs[i], zs[j], st, cS, cA); cs[k * 3] = cS.r; cs[k * 3 + 1] = cS.g; cs[k * 3 + 2] = cS.b; ca[k * 3] = cA.r; ca[k * 3 + 1] = cA.g; ca[k * 3 + 2] = cA.b;
      if (i < NX - 1 && j < NZ - 1) idx.push(k, k + NX, k + 1, k + 1, k + NX, k + NX + 1); }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setAttribute('color', new THREE.BufferAttribute(cs, 3)); tg.setAttribute('aC2', new THREE.BufferAttribute(ca, 3)); tg.setIndex(idx); tg.computeVertexNormals();
    mesh(tg, tm).frustumCulled = false; stats.terrain = NX + 'x' + NZ;
    // ── far terrain (polar mesh around the valley centre, the step grows with distance) with the same material as the near mesh: no visible seam ──
    { const x0 = xs[0], x1 = xs[NX - 1], z0 = zs[0], z1 = zs[NZ - 1], NA = 400, rr = []; for (let r = 230, st = 8; r < LAND.R_OUT; st *= 1.026, r += st) rr.push(r); rr.push(LAND.R_OUT + 60);
      const NR = rr.length, fp = new Float32Array(NA * NR * 3), fu = new Float32Array(NA * NR * 2), fc = new Float32Array(NA * NR * 3), fi = [];
      // din > 0 = the vertex lies inside the near mesh: deep inside it goes underground, near the edge just under the near mesh; the last ring is a skirt downward
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = i / NA * Math.PI * 2, x = LAND.CX + Math.cos(a) * rr[j], z = Math.sin(a) * rr[j], k = j * NA + i, din = Math.min(x - x0, x1 - x, z - z0, z1 - z);
        fp[k * 3] = x; fp[k * 3 + 1] = din > 40 ? -9 : terrH(x, z) - (din > 0 ? .7 : 0) - (j === NR - 1 ? 260 : 0); fp[k * 3 + 2] = z; fu[k * 2] = x; fu[k * 2 + 1] = z; fc[k * 3] = .25; fc[k * 3 + 1] = .5; fc[k * 3 + 2] = .12;
        if (j < NR - 1) { const k1 = j * NA + (i + 1) % NA; fi.push(k, k1, k + NA, k1, k1 + NA, k + NA); } }
      const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); fg.setAttribute('uv', new THREE.BufferAttribute(fu, 2)); fg.setAttribute('color', new THREE.BufferAttribute(fc, 3)); fg.setAttribute('aC2', new THREE.BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
      if (fg.attributes.normal.getY(NA * 30 + 5) < 0) console.error('hill_line: the far terrain is wound inside out');
      mesh(fg, tm, false).frustumCulled = false; stats.far = NA + 'x' + NR; } }

  // ── trees: crowns of lumps and conifers as in the depot yard; summer -> autumn colour by uAut ──
  const leafMat = key => season(new THREE.MeshStandardMaterial({ roughness: .92, metalness: 0, envMapIntensity: .55 }), key, s => { s.uniforms.uSunV = uSunV; s.uniforms.uSunC = uSunC;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLp; uniform vec3 uSunV, uSunC;
      float lh(vec3 p){ p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
      float ln(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(mix(lh(i), lh(i + vec3(1, 0, 0)), f.x), mix(lh(i + vec3(0, 1, 0)), lh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lh(i + vec3(0, 0, 1)), lh(i + vec3(1, 0, 1)), f.x), mix(lh(i + vec3(0, 1, 1)), lh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float rimF = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))); if (rimF > .76 + (ln(vLp * 7. + 3.) - .5) * .7 + (ln(vLp * 19.) - .5) * .5) discard; }
      { vec3 q = vLp * 11.; vec3 nz = vec3(ln(q), ln(q + 17.3), ln(q + 41.7)) - .5; normal = normalize(normal + nz * 1.1); float cl = ln(vLp * 4.1 + 5.) * .55 + ln(vLp * 13. + 2.) * .45; diffuseColor.rgb *= mix(.42, 1.25, cl) * mix(.22, 1.1, smoothstep(-.8, .6, vLp.y)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 Vv = normalize(vViewPosition); float back = pow(max(dot(-Vv, normalize(uSunV)), 0.), 3.), rim = pow(1. - max(dot(normal, Vv), 0.), 1.6);
        totalEmissiveRadiance += diffuseColor.rgb * uSunC * back * (.04 + rim * .7); }`); });
  const sunHook = (r, s, cam) => { uSunV.value.copy(ctx.sunDir).transformDirection(cam.matrixWorldInverse); uSunC.value.copy(ctx.sun.color).multiplyScalar(Math.min(1, ctx.sun.intensity / 8)); };
  { const R = rng(1905), lump = d => { const ge = new THREE.IcosahedronGeometry(1, d), p = ge.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 1.7 + 5, y * 1.7 + z * 1.3 + 2, 3) - .5) * .7; p.setXYZ(i, x * k, y * k * (y < 0 ? .7 : 1), z * k); } ge.computeVertexNormals(); return ge; };
    const near = [], mid = [], far = [], firs = [], trunks = [], palS = ['#5a7f33', '#4c7230', '#6a8f3a', '#42662c', '#618634', '#7a9c40'].map(C), palA = ['#c8641c', '#d98a1e', '#a8321a', '#d9a520', '#8f2a1c', '#b7791f', '#c9b03a', '#c8641c', '#a8321a', '#6a7a2e'].map(C), firS = ['#213d33', '#1c352c', '#284538'].map(C), firA = ['#1f372d', '#1a3028', '#263f33'].map(C);
    const tree = (x, z, uu, sgn) => { const a3 = w3(x), fir = R() < .15 + .3 * w2(x) + .1 * a3 * sst(20, 60, uu), s = Math.min(1.34, .8 + R() * .55) * (1 + Math.min(.2, Math.max(0, uu - 16) / 300)) * (1 + .55 * a3 * Math.max(0, 1 - uu / 32)), lean = a3 * Math.max(0, 1 - uu / 14) * (sgn > 0 ? 1.2 + R() * 1.3 : 1.6 + R() * 1.9), k = R(), v = .8 + R() * .45;
      const rec = { x, z, y: terrH(x, z), s, r: R() * 6.3, k, lz: fir ? 0 : -sgn * lean, c: (fir ? firS : palS)[Math.floor(R() * (fir ? 3 : 6))].clone().multiplyScalar(v), c2: (fir ? firA : palA)[Math.floor(R() * (fir ? 3 : 10))].clone().multiplyScalar(v) };
      if (fir) firs.push(rec); else (uu < 16 ? near : uu < 110 ? mid : far).push(rec); if (uu < 330) trunks.push(rec); };
    for (const sgn of [1, -1]) for (let u = sgn > 0 ? 6.5 : 6.0; u < 328;) { const sp = 3.4 + .03 * u; for (let x = -590; x < 1210; x += sp) { const xx = x + (R() - .5) * sp, uu = u + R() * sp * .8, z = sgn > 0 ? ZP + uu : ZN - uu; if (R() < woods(xx, z)) tree(xx, z, uu, sgn); } u += sp * .86; }
    const crown = (t, j, d) => { const rx = (j ? 1.15 + .25 * ((j * 7 + t.k * 10) % 1) : 1.75) * t.s, ry = rx * (1.05 + .35 * t.k), a = t.r + j * 1.55, o = j ? (1.25 + .4 * ((j * 3 + t.k * 5) % 1)) * t.s : 0;
      d.position.set(t.x + Math.cos(a) * o, t.y + 5.0 * t.s + (j ? [0, -.9, .5, -.3, 1.0][j] * t.s : 1.3 * t.s), t.z + t.lz + Math.sin(a) * o); d.rotation.set(t.k, t.r + j * 2.1, 0); d.scale.set(rx, ry, rx * (.85 + t.k * .3)); };
    const hook = list => list.forEach(m => { m.onBeforeRender = sunHook; });
    hook(inst(lump(2), leafMat('crown'), near, crown, { per: 5 })); hook(inst(lump(1), leafMat('crown'), mid, crown, { per: 5 })); hook(inst(lump(1), leafMat('crown'), far, crown, { per: 3, cast: false }));
    const cone = new THREE.LatheGeometry([[.02, .5], [.30, .22], [.14, .22], [.52, -.06], [.26, -.06], [.78, -.36], [.34, -.36], [1.0, -.5], [.02, -.5]].reverse().map(([r, y]) => new THREE.Vector2(r, y)), 10); cone.computeVertexNormals();   // profile from the bottom up: the faces point outward
    hook(inst(cone, leafMat('crown'), firs, (t, j, d) => { const h = 11 * t.s; d.position.set(t.x, t.y + h * .5 + 1.2, t.z); d.rotation.set(0, t.r, 0); d.scale.set(2.0 * t.s, h, 2.0 * t.s); }));
    const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    inst(new THREE.CylinderGeometry(.16, .26, 1, 7), M.matte('#3b2d24', .9), trunks.map(t => ({ x: t.x, y: t.y, z: t.z, s: t.s, lz: t.lz, k: 0 })), (t, j, d) => { const h = 4.9 * t.s; dir.set(0, h, t.lz); const len = dir.length(); d.quaternion.setFromUnitVectors(up, dir.normalize()); d.position.set(t.x, t.y + h * .5 - .2, t.z + t.lz * .5); d.scale.set(Math.max(1, t.s), len + .4, Math.max(1, t.s)); });
    // distant trees (outside the near mesh, up to 1.5 km from the track): one lump on a thin trunk, no shadow
    { const farT = []; for (let i = 0; i < 26000; i++) { const x = LAND.CX + (R() * 2 - 1) * 1900, z = (R() * 2 - 1) * 1500; if (Math.abs(z) < 330 && x > -590 && x < 1210) continue;
        if (R() < woods(x, z) * 1.6) { const v = .8 + R() * .45, s = .95 + R() * .6; farT.push({ x, z, y: terrH(x, z), s, r: R() * 6.3, k: R(), c: palS[Math.floor(R() * 6)].clone().multiplyScalar(v), c2: palA[0] }); } }
      hook(inst(lump(1), leafMat('crown'), farT, (t, j, d) => { d.position.set(t.x, t.y + 5.6 * t.s, t.z); d.rotation.set(t.k, t.r, 0); d.scale.set(2.5 * t.s, 2.7 * t.s, 2.5 * t.s); }, { cast: false }));
      inst(new THREE.CylinderGeometry(.2, .3, 1, 5), M.matte('#3b2d24', .9), farT.map(t => ({ x: t.x, y: t.y, z: t.z, s: t.s, k: 0 })), (t, j, d) => { d.position.set(t.x, t.y + 2.2 * t.s, t.z); d.scale.set(t.s, 4.6 * t.s, t.s); }, { cast: false }); stats.farTrees = farT.length; }
    // hedges near the track (up to ~260 m) as rows of dark lumps; farther away only the line of the landscape shader
    { const hed = [], hc = ['#245a26', '#2b6a2a', '#1f4f24'].map(C); for (let x = -560; x < 1180; x += 2.1) for (let z = -262; z < 272; z += 2.1) { const xx = x + (R() - .5) * 1.6, zz = z + (R() - .5) * 1.6;
        if ((zz > -30 && zz < 56) || (xx > 56 && xx < 744 && zz < -9 && zz > -138) || (zz > 40 && zz < 112 && Math.abs(xx - CRESTS[1]) < 75)) continue; const F = LAND.fieldAt(FD, xx, zz);   /* no hedges in the band of both tracks and the embankments */ if (F.hedge > 1.5 || F.road < 4 || Math.abs(zz - LAND.riverZ(xx)) < 12) continue;
        hed.push({ x: xx, z: zz, y: terrH(xx, zz), s: .8 + R() * .5, r: R() * 6.3, k: R(), c: hc[Math.floor(R() * 3)].clone().multiplyScalar(.8 + R() * .4), c2: palA[0] }); }
      hook(inst(lump(0), leafMat('crown'), hed, (t, j, d) => { d.position.set(t.x, t.y + .7 * t.s, t.z); d.rotation.set(t.k, t.r, 0); d.scale.set(1.3 * t.s, 1.0 * t.s, 1.3 * t.s); })); stats.hedge = hed.length; }
    stats.trees = near.length + mid.length + far.length; stats.firs = firs.length; }

  // ── grass: low tufts in the corridor (crossed cards, normal up) ──
  { const R = rng(733), list = [], gS = [C('#5fa536'), C('#7cc044'), C('#519a30')], gA = [C('#b08a30'), C('#d2ae52'), C('#8a7a36')];
    const tex = canvasTex(128, 128, (c, w, h) => { const Rg = rng(9); c.clearRect(0, 0, w, h); for (let i = 0; i < 22; i++) { const x0 = 8 + Rg() * (w - 16), hh = h * (.45 + Rg() * .55), lean = (Rg() - .5) * 46, bw = 3 + Rg() * 3.5, gr = c.createLinearGradient(0, h, 0, h - hh), v = 150 + Rg() * 80;
        gr.addColorStop(0, `rgb(${v * .8},${v * .8},${v * .8})`); gr.addColorStop(1, `rgb(${v},${v},${v})`); c.fillStyle = gr; c.beginPath(); c.moveTo(x0 - bw, h); c.quadraticCurveTo(x0 - bw * .4 + lean * .3, h - hh * .6, x0 + lean, h - hh); c.quadraticCurveTo(x0 + bw * .6 + lean * .3, h - hh * .6, x0 + bw, h); c.closePath(); c.fill(); } });
    const add = (z0, z1, den, h0, h1) => { for (let i = Math.round(1020 * Math.abs(z1 - z0) * den); i > 0; i--) { const x = -60 + R() * 1020, z = z0 + R() * (z1 - z0), u = Math.max(z - ZP, ZN - z), a3 = w3(x), a2 = w2(x), k = R(), j = Math.floor(R() * 3), s = h0 + (h1 - h0) * R();
        if (R() < (u > 0 ? a3 * .8 + a2 * (z > 0 ? .55 : .3) : a3 * .6)) continue; list.push({ x, z, y: terrH(x, z), s, r: R() * 3.14, k, c: gS[j].clone().multiplyScalar(.8 + k * .5), c2: gA[j].clone().multiplyScalar(.8 + k * .5) }); } };
    add(2.75, 9, 6, .12, .26); add(-3.4, -4, 6, .12, .24);   /* the embankment sides are mown, no tufts */
    const pl = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), tg = G.merge([pl, pl.clone().rotateY(Math.PI / 2)]); { const nr = tg.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, 0, 1, 0); }
    const gm = season(new THREE.MeshStandardMaterial({ map: tex, alphaTest: .4, side: THREE.DoubleSide, roughness: .9, metalness: 0, envMapIntensity: .5 }), 'tuft', s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(vNormal);'); });
    inst(tg, gm, list, (t, j, d) => { d.position.set(t.x, t.y - .02, t.z); d.rotation.set(0, t.r, 0); const w = t.s * (1.0 + t.k * .7); d.scale.set(w, t.s, w); }, { cast: false }); stats.tufts = list.length; }

  // ── fallen leaves: on the ballast, sleepers and rail heads, densest around x 630-880; uLeaves sets the visible share (threshold aK) ──
  const lm = new THREE.MeshStandardMaterial({ alphaTest: .5, side: THREE.DoubleSide, roughness: .7, metalness: 0, envMapIntensity: .8 });
  { const R = rng(907), pal = ['#c8641c', '#d98a1e', '#a8321a', '#d9a520', '#8f4a1c', '#b7791f', '#c2452a'].map(C), list = [], den = x => 1.6 + 24 * (sst(628, 662, x) - sst(848, 884, x)), cnt = v => Math.floor(v) + (R() < v % 1 ? 1 : 0);
    const push = (x, z, y) => list.push({ x, z, y, k: R(), s: .08 + R() * .09, q: .02 + .98 * R(), c: pal[Math.floor(R() * pal.length)].clone().multiplyScalar(.7 + R() * .5) });
    for (let x = -20; x < 920; x++) { const dn = den(x);
      for (let i = cnt(dn * (zA - zD)); i > 0; i--) { const xx = x + R(), z = zD + R() * (zA - zD); if (railZ.some(r => Math.abs(z - r) < .11)) continue; const fr = ((xx - XA) / .6) % 1, onTie = Math.min(fr, 1 - fr) * .6 < .1 && TZ.some(tz => Math.abs(z - tz) < 1.26); push(xx, z, formY(xx) + bedY(z) + (onTie ? .036 : .01)); }
      for (const r of railZ) for (let i = cnt(dn * .28); i > 0; i--) { const xx = x + R(); push(xx, r + (R() - .5) * .05, formY(xx) + RT + .006); }                 // on the rail head
      for (let i = cnt(dn * .5 * 11); i > 0; i--) { const xx = x + R(), z = R() < .79 ? zA + R() * 8.7 : zD - R() * 2.3; push(xx, z, terrH(xx, z) + .012); } }      // beside the bed and at the foot of the banks
    lm.map = canvasTex(64, 64, (c, w, h) => { c.clearRect(0, 0, w, h); const gr = c.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#fff'); gr.addColorStop(1, '#b9b9b9'); c.fillStyle = gr; c.beginPath(); c.moveTo(3, 32); c.bezierCurveTo(14, 2, 44, 6, 61, 32); c.bezierCurveTo(44, 58, 14, 62, 3, 32); c.fill();
      c.strokeStyle = '#6a6a6a'; c.lineWidth = 2; c.beginPath(); c.moveTo(4, 32); c.lineTo(58, 32); for (const x of [18, 30, 42]) { c.moveTo(x, 32); c.lineTo(x + 9, 18); c.moveTo(x, 32); c.lineTo(x + 9, 46); } c.stroke(); });
    lm.onBeforeCompile = s => { s.uniforms.uLeaves = uLeaves; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aK; uniform float uLeaves;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed *= step(aK, uLeaves);'); }; lm.customProgramCacheKey = () => 'hillline-leaf';
    const lg = new THREE.PlaneGeometry(1, 1, 2, 2).rotateX(-Math.PI / 2); { const p = lg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, .5 * p.getZ(i) ** 2 + .12 * p.getX(i) * p.getZ(i)); lg.computeVertexNormals(); }
    inst(lg, lm, list, (t, j, d) => { d.rotation.order = 'ZYX'; d.position.set(t.x, t.y, t.z); d.rotation.set((t.k - .5) * .5, t.k * 40, Math.atan(slope(t.x)) + (t.q - .5) * .3); d.scale.set(t.s * (1.1 + t.k * .5), t.s, t.s * .9); }, { cast: false }); stats.leaves = list.length; }

  // ── rocks: only smaller stones on the meadows away from the tracks, the town and the camera meadow ──
  { const R = rng(404), list = [], rgG = new THREE.IcosahedronGeometry(1, 2), p = rgG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (fbm(x * 1.3 + 9, y * 1.3 + z * 1.7 + 4, 3) - .45) * .95; p.setXYZ(i, x * k, y * k, z * k); } rgG.computeVertexNormals();
    const rockOk = (x, z, s) => (z > 50 + s * 2 || z < -36 - s * 2) && !(x > 56 && x < 744 && z < -9 && z > -138) && !(Math.abs(x - CRESTS[1]) < 80 && z > 40 && z < 115);
    const add = (x, z, s0, sink = .35) => { const s = Math.min(1.5, s0); if (!rockOk(x, z, s)) return; list.push({ x, z, y: terrH(x, z) - s * sink, s, r: R() * 6.3, k: R(), c: C('#8f867c').multiplyScalar(.62 + R() * .5) }); };
    for (let i = 0; i < 90; i++) { const s = .7 + R() * R() * 4.2; add(385 + R() * 215, ZP + 1.4 * s + .5 + R() * R() * 120, s); }
    for (let i = 0; i < 34; i++) { const s = .6 + R() * R() * 2.6; add(385 + R() * 215, ZN - 1.4 * s - 2 - R() * 70, s); }
    for (let i = 0; i < 170; i++) { const s = .45 + R() * R() * 1.3, u = 1.4 * s + .2 + R() * 5.5; add(636 + R() * 310, R() < .5 ? ZP + u : ZN - u, s, .5); }
    for (let i = 0; i < 46; i++) { const s = .35 + R() * R() * 1.1, u = 1.4 * s + 1 + R() * 40; add(-40 + R() * 420, R() < .5 ? ZP + u : ZN - u, s, .4); }
    inst(rgG, new THREE.MeshStandardMaterial({ roughness: .94, metalness: 0, envMapIntensity: .6 }), list, (t, j, d) => { d.position.set(t.x, t.y, t.z); d.rotation.set(t.k * .6, t.r, (t.k - .5) * .5); d.scale.set(t.s * (1 + t.k * .3), t.s * (.62 + t.k * .35), t.s * (1.25 - t.k * .25)); }); stats.rocks = list.length; }

  // ── small track works: telegraph on the -Z side (x 18-612), four lanterns on posts (x 668-830), white numbered posts 1-3 ──
  { const wood = M.matte('#4a3a2e', .9), iron = M.iron(.6), white = M.matte('#e9e6dc', .6), parts = new Map(), put = (mat, geo, x, y, z, ry = 0) => { if (!parts.has(mat)) parts.set(mat, []); parts.get(mat).push(geo.clone().rotateY(ry).translate(x, y, z)); };
    const poles = [], PZ = -9.15; for (let x = 18; x <= 612; x += 45.7) poles.push({ x, y: terrH(x, PZ) });
    const pg = new THREE.CylinderGeometry(.10, .14, 8.6, 8), ag = new THREE.BoxGeometry(.12, .12, 1.8), ig = new THREE.CylinderGeometry(.035, .045, .13, 6), WZ = [-.75, -.3, .3, .75];
    for (const p of poles) { put(wood, pg, p.x, p.y + 4.0, PZ); put(wood, ag, p.x, p.y + 7.6, PZ); for (const w of WZ) put(M.matte('#cfd8d2', .4), ig, p.x, p.y + 7.72, PZ + w); }
    for (const w of WZ) { const pts = []; poles.forEach((p, i) => { if (i) { const q = poles[i - 1]; pts.push(new THREE.Vector3((p.x + q.x) / 2, (p.y + q.y) / 2 + 7.8 - .55, PZ + w)); } pts.push(new THREE.Vector3(p.x, p.y + 7.8, PZ + w)); });
      put(iron, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), (poles.length - 1) * 12, .012, 4), 0, 0, 0); }
    const LZ = -8.45, glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 3.4, .9) }), lamps = [], halo = new THREE.SpriteMaterial({ map: canvasTex(64, 64, (c, w, h) => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.clearRect(0, 0, w, h); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), color: new THREE.Color(1.5, .62, .16), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }); for (const x of [668, 722, 776, 830]) { const y = terrH(x, LZ);
      put(wood, G.rbox(.13, 3.1, .13, .015, 1), x, y + 1.45, LZ); put(iron, new THREE.BoxGeometry(.04, .04, .62), x, y + 2.92, LZ + .29); put(iron, new THREE.BoxGeometry(.012, .1, .012), x, y + 2.86, LZ + .52);
      put(iron, new THREE.ConeGeometry(.15, .1, 4), x, y + 2.80, LZ + .52, Math.PI / 4); put(iron, new THREE.BoxGeometry(.2, .02, .2), x, y + 2.46, LZ + .52); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(iron, new THREE.BoxGeometry(.016, .28, .016), x + a * .085, y + 2.61, LZ + .52 + b * .085);
      put(glow, new THREE.BoxGeometry(.14, .24, .14), x, y + 2.61, LZ + .52); const pl = new THREE.PointLight(new THREE.Color(1, .52, .2), 95, 22, 2); pl.position.set(x, y + 2.55, LZ + .78); g.add(pl); lamps.push(pl);
      const sp = new THREE.Sprite(halo); sp.position.set(x, y + 2.61, LZ + .52); sp.scale.setScalar(2.4); sp.renderOrder = 10; g.add(sp); }
    [300, 560, 860].forEach((x, i) => { const z = -8.7, y = terrH(x, z); put(white, G.rbox(.15, 1.5, .15, .015, 1), x, y + .7, z); put(iron, new THREE.BoxGeometry(.19, .05, .19), x, y + 1.47, z);
      const t = canvasTex(128, 128, (c, w, h) => { c.fillStyle = '#efece2'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17181c'; c.lineWidth = 9; c.strokeRect(6, 6, w - 12, h - 12); c.fillStyle = '#17181c'; c.font = 'bold 92px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), w / 2, h / 2 + 6); });
      const pm = mesh(new THREE.BoxGeometry(.5, .5, .03), new THREE.MeshStandardMaterial({ map: t, roughness: .55, metalness: 0 })); pm.position.set(x - .05, y + 1.14, z + .09); pm.rotation.y = -.64; });
    for (const [mat, list] of parts) mesh(G.merge(list), mat, mat !== glow); stats.poles = poles.length; stats.lamps = lamps.length; }

  // ── drizzle: a volume of short streaks around the camera (wrapped modulo), a pure function of ctx.U.time; uRain sets the density ──
  const rain = (() => { const N = 9000, R = rng(313), a = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) a[i] = R();
    const ge = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); ge.setAttribute('position', pl.attributes.position); ge.setIndex(pl.index); ge.setAttribute('aS', new THREE.InstancedBufferAttribute(a, 4)); ge.instanceCount = N;
    const mat = ctx.keepAlpha(new THREE.ShaderMaterial({ depthWrite: false, side: THREE.DoubleSide, uniforms: { uTime: ctx.U.time, uRain, uCol: { value: new THREE.Color(.84, .89, .98) } },
      vertexShader: `attribute vec4 aS; uniform float uTime, uRain; varying float vA; varying vec2 vP;
        void main(){ vec3 box = vec3(24., 16., 24.), vel = vec3(1.1, -(6.5 + aS.w * 3.), .35), rel = mod(aS.xyz * box + vel * uTime - cameraPosition, box) - box * .5, wp = cameraPosition + rel;
          vec3 dir = normalize(vel), sd = normalize(cross(dir, normalize(-rel))); float dist = length(rel); wp += dir * (position.y * (.22 + .2 * aS.w)) + sd * (position.x * (.0035 + .003 * fract(aS.w * 7.3)));
          vA = step(fract(aS.x * 91.7 + aS.y * 57.3), uRain) * smoothstep(1.5, 3.5, dist) * (1. - smoothstep(9., 12., dist)); vP = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.); }`,
      fragmentShader: `uniform vec3 uCol; varying float vA; varying vec2 vP; void main(){ float a = vA * (1. - smoothstep(.2, .5, abs(vP.y))) * .28; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }` }));
    const m = new THREE.Mesh(ge, mat); m.frustumCulled = false; m.renderOrder = 20; m.visible = false; g.add(m); return m; })();

  // ── sky (world/skies.js) and environment light per light state; the dome follows the camera (the line is far from the world origin) ──
  const SK = o.sky ? null : await ctx.optional('world/skies'), sky = o.sky || (SK && await SK.build(ctx, { preset: o.preset || 'hill_day' }));
  const follow = () => { if (sky && sky.dome && !sky.dome.userData.follow) { sky.dome.userData.follow = 1; sky.dome.onBeforeRender = (r, s, cam) => { sky.dome.position.setFromMatrixPosition(cam.matrixWorld); sky.dome.updateMatrixWorld(); }; } };
  const baked = new Set();
  // fog and far-haze colours follow the horizon of the sky (as the original film did after every setState): the far plain and hills fade into the sky
  const haze = (k = .9) => { const u = sky && sky.dome && sky.dome.material.uniforms; if (!u || !u.uHor) return; const hor = u.uHor.value, P = ctx.post.P; P.fogCol.copy(hor).multiplyScalar(k); P.fogSun.copy(hor).multiplyScalar(k * 1.08); P.farCol.copy(hor); if (u.uGlow) P.farGlow.copy(u.uGlow.value).multiplyScalar(u.uGlowAmt ? u.uGlowAmt.value : 1); };

  const wetM = [[bm, .28, .5, .9], [tieM, .34, .6, .8], [rm, .25, .5, .5], [hm, 0, .7, .4], [sm, .28, .55, .6], [tm, .14, .16, .25], [lm, .12, .5, .5]].map(([m, dk, gl, ev]) => ({ m, dk, gl, ev, c: m.color.clone(), r: m.roughness, e: m.envMapIntensity }));
  const toWorld = (x, y, z) => g.localToWorld(new THREE.Vector3(x, y, z));
  const api = { group: g, sky, origin: g.position.clone(), rot: g.rotation.y, CRESTS, HUMP, trackY, slope, groundY, stats, haze, mats: { bm, sm, tieM, rm, hm, plM }, toWorld,
    at(x, track = 0, dy = 0) { return toWorld(x, trackY(x) + dy, TZ[track] ?? 0); },
    frame(x, track = 0) { return { position: api.at(x, track), rotationZ: Math.atan(slope(x)), rotationY: g.rotation.y }; },
    set(p = {}) { if (p.autumn !== undefined) uAut.value = p.autumn; if (p.leaves !== undefined) uLeaves.value = p.leaves; if (p.rain !== undefined) { uRain.value = p.rain; rain.visible = p.rain > .001; }
      if (p.wet !== undefined) for (const w of wetM) { w.m.color.copy(w.c).multiplyScalar(1 - w.dk * p.wet); w.m.roughness = w.r * (1 - w.gl * p.wet); w.m.envMapIntensity = w.e * (1 + w.ev * p.wet); } },
    // light state + its sky preset; the environment light of each state is baked once, on first use
    state(name) { ctx.setState(name, false, true); if (sky) { const pr = SKY_OF[name] || o.preset || 'hill_day'; sky.set(pr); follow();
        if (!baked.has(name)) { baked.add(name); if (sky.stateOf && sky.stateOf(pr) === name) sky.bake(pr); else sky.bake(name); ctx.setState(name, false, true); } haze(); } },
    shadowAt(x, { half = 60, z = ZC } = {}) { const s = ctx.sun, D = Math.max(110, half * 1.5), c = s.shadow.camera, p = toWorld(x, trackY(x), z); ctx.setShadowCenter(p.x, p.z); s.target.position.copy(p);
      s.position.copy(ctx.sunDir).multiplyScalar(D).add(s.target.position); s.target.updateMatrixWorld(); s.updateMatrixWorld(); Object.assign(c, { left: -half, right: half, top: half, bottom: -half, near: 10, far: 2 * D - 10 }); c.updateProjectionMatrix(); } };
  // named world cameras [x, y, z, tx, ty, tz, fov] (y relative to the flat of crest 2): drone over the valley, high and wide, from the crest along the track,
  //   the hump from the meadow (+Z, far and close: meadow, slope), behind the town looking at the hump (-Z), looking back along the line
  { const C2 = CRESTS[1], F0 = trackY(C2) - RT, P = (x, y, z) => toWorld(x, F0 + y, z).toArray(), K = (a, b, f) => [...a, ...b, f];
    api.cams = { drone: K(P(C2 - 170, 62, -22), P(C2 + 420, -6, 6), 50), high: K(P(C2 - 420, 210, -160), P(C2 + 600, -20, 30), 55), crest: K(P(C2 - 16.5, 1.9, 1.2), P(C2 + 40, 1.2, .2), 44),
      meadow: K(P(C2 + 30, -9.5, 95), P(C2, -2, 0), 46), slope: K(P(C2 + 22, -10.1, 50), P(C2 - 14, -2, 24), 50), town: K(P(C2 - 40, -8, -200), P(C2 + 20, -3, 0), 46), back: K(P(C2 + 60, 30, 10), P(C2 - 300, 0, 0), 50) }; }
  if (sky) { follow(); api.state(o.state || 'hill'); }
  api.buildMs = stats.ms = Math.round(performance.now() - T0); return api;
}
// sky preset for each light state of the line (world/skies.js)
export const SKY_OF = { hill: 'hill_day', hillrace: 'hill_day', hillaft: 'hill_day', hillgold: 'hill_golden', summer: 'clear_summer', grey: 'overcast', drizzle: 'drizzle' };
