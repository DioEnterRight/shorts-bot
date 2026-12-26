// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/fleet.js: background ships and aircraft for sea worlds: correct, recognisable silhouettes with clean surfaces and detail only where a camera comes close (built to be seen
// at hundreds of metres to kilometres; the hero ship is props/bismarck.js). Ships: bow +X, starboard +Z, origin = middle of the ship on the waterline (y = 0), units metres.
// Grey paint, no flags, no lettering, no emblems. Hull plating and the flight deck are baked textures in metres; paint colours ride on vertex colours.
//   carrier(ctx, { lod = 0 })   aircraft carrier HMS Ark Royal (1941): flight deck 243.8 x 29.3 m, top at DIMS.carrier.deckY 18, forward edge x = deckBow 118, starboard island with the funnel,
//       sponsons with twin 4.5" turrets, pom-poms, catwalks, lifts and arrester wires
//       → { group, root, set({ pitch, heave, roll, wet 0-1 }), anchors: { deckBow, island, funnel, spots[5] (aircraft spots on the centre line), bowWL }, DIMS }
//   battleship(ctx, { kind: 'kgv' | 'rodney', lod = 0, smoke = true }) → { group, plumes, set({ t, smoke 0-1 }), anchors: { funnels[], turrets[] }, DIMS }
//       King George V (quadruple / twin / quadruple main turrets, two funnels) or Rodney (three triple turrets forward, tower bridge, one funnel). Funnel smoke = kit/steam plume
//       in world space; call set({ t }) every frame after moving the ship (the plumes follow its position and heading; set({ smoke: 0 }) hides them).
//   hood(ctx, { lod = 1 })      HMS Hood, silhouette for the horizon (from ~1.5 km) → { group, set(), anchors: { funnels }, DIMS }
//   coast(ctx, { x0 = 0 })      a coastline 16 km long (along z) at x = x0, land toward +X: beach, hills in the haze, a pale morning band of haze at the water → { group, set({ glow }) }
//   swarm(ctx, n = 10, { coastX = 0 })   monoplanes circling 300-560 m above the coast at coastX (world space, do not move the group) → { group, set({ t }) }
//   towTarget(ctx)              tow plane + 40 m line + RED target sleeve; origin = centre of the sleeve, the plane flies toward +X → { group, set({ t }), anchors: { target, plane } }
//   ghost(ctx)                  translucent pale-blue fighter made of light (additive), nose +X, span 10.2 m → { group, set({ k 0-1 }) }  (an idea, a memory, a projection)
//   build(ctx, { what, ...o })  the same as calling by name (what = 'carrier' | 'kgv' | 'rodney' | 'hood' | 'coast' | 'swarm' | 'towTarget' | 'ghost')
// lod: 0 = railings and small detail, 1 = from ~600 m, (hood) 1 only. Light: world/states_sea.js, sea: sets/sea.js (hull() and trail() give bow waves and wakes).
// demo(ctx): t = 0-3 sheet of the line-up (carrier, King George V, Rodney, Hood side by side 75 m apart, bows to the north, sea_day), 4-6 light strip (sea_grey, sea_storm, sea_dawn),
//   reference views of the before/after board: 7 carrier bow and island from the starboard bow (sea_grey, wet deck), 8 carrier bow overhang pitching in the storm (sea_storm),
//   9 King George V and Rodney steaming with smoke, seen from astern and above, Ark Royal and the battleship of props/bismarck.js far ahead (sea_grey);
//   feature views: 10 all ships stacked to scale, side view with a long lens (plus props/bismarck.js, the tow target and the ghost), 11 coast with the circling swarm behind
//   the battleship (sea_grey), 12 tow plane and red sleeve (sea_day), 13 the ghost fighter at dusk (sea_storm)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const { G } = M, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const DIMS = {
  carrier: { len: 243.8, lenWL: 207, beam: 28.9, deckW: 29.3, deckY: 18, deckBow: 118, deckStern: -125.8, draught: 7 },
  kgv: { len: 227.1, beam: 31.4, draught: 9.9 }, rodney: { len: 216.4, beam: 32.3, draught: 9.1 }, hood: { len: 262.3, beam: 31.8, draught: 9.8 },
  tow: { line: 40 }, ghost: { span: 10.2, len: 9.1 },
};

// ── triangles with automatic orientation (normal toward a given direction) ─────────────────────────────────────────────
class Acc {
  constructor() { this.p = []; this.u = []; this.c = []; }
  tri(a, b, c, ua, ub, uc, col, out) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    if (Math.hypot(...n) < 1e-7) return; if (out && n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) { [b, c] = [c, b]; [ub, uc] = [uc, ub]; }
    this.p.push(...a, ...b, ...c); this.u.push(...ua, ...ub, ...uc); for (let i = 0; i < 3; i++) this.c.push(...col);
  }
  quad(a, b, c, d, uv, col, out) { this.tri(a, b, c, uv[0], uv[1], uv[2], col, out); this.tri(a, c, d, uv[0], uv[2], uv[3], col, out); }
  geo(smooth = false) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); if (smooth) g = mergeVertices(g, 1e-3); g.computeVertexNormals(); return g; }
}
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const W1 = [1, 1, 1];
// hull lofted from sections: hb(x, y) = half beam, levels = heights (colour bands follow the faces), deckY(x) = top of the side; → { side, deck } geometries (UV: side x / 8, y / 2.4; deck (z, x) in metres)
function loft({ xs, levels, hb, deckY, bands, deckHb = null }) {
  const S = new Acc(), D = new Acc();
  const pt = (x, y, s) => [x, y, s * hb(x, y)];
  for (let i = 0; i < xs.length - 1; i++) {
    const xa = xs[i], xb = xs[i + 1], ta = deckY(xa), tb = deckY(xb);
    const lv = (x, t) => [...levels.filter(y => y < t - .05), t];
    const la = lv(xa, ta), lb = lv(xb, tb), n = Math.max(la.length, lb.length);
    const ya = j => la[Math.min(j, la.length - 1)], yb = j => lb[Math.min(j, lb.length - 1)];
    for (let j = 0; j < n - 1; j++) { const col = bands(ya(j), ya(j + 1));
      for (const s of [1, -1]) { const a = pt(xa, ya(j), s), b = pt(xb, yb(j), s), c = pt(xb, yb(j + 1), s), d = pt(xa, ya(j + 1), s);
        S.quad(a, b, c, d, [[xa / 8, ya(j) / 2.4], [xb / 8, yb(j) / 2.4], [xb / 8, yb(j + 1) / 2.4], [xa / 8, ya(j + 1) / 2.4]], col, [0, 0, s]); } }
    // bottom
    const y0a = la[0], y0b = lb[0]; S.quad(pt(xa, y0a, 1), pt(xa, y0a, -1), pt(xb, y0b, -1), pt(xb, y0b, 1), [[0, 0], [0, 1], [1, 1], [1, 0]], bands(-99, -98), [0, -1, 0]);
    // deck
    const ha = deckHb ? deckHb(xa) : hb(xa, ta), hbb = deckHb ? deckHb(xb) : hb(xb, tb);
    D.quad([xa, ta, -ha], [xa, ta, ha], [xb, tb, hbb], [xb, tb, -hbb], [[-ha, xa], [ha, xa], [hbb, xb], [-hbb, xb]], W1, [0, 1, 0]);   // UV in metres (planks along the ship)
  }
  // transom (if the profile at the first section is not zero)
  const x0 = xs[0], t0 = deckY(x0), l0 = [...levels.filter(y => y < t0 - .05), t0];
  for (let j = 0; j < l0.length - 1; j++) S.quad(pt(x0, l0[j], 1), pt(x0, l0[j + 1], 1), pt(x0, l0[j + 1], -1), pt(x0, l0[j], -1), [[0, 0], [0, 1], [1, 1], [1, 0]], bands(l0[j], l0[j + 1]), [-1, 0, 0]);
  return { side: S.geo(true), deck: D.geo() };   // side with smooth normals (the colour bands stay sharp)
}
const range = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
const stations = (x0, x1, fine = []) => { const s = new Set(range(x0, x1, Math.ceil((x1 - x0) / 4)).map(v => +v.toFixed(2))); for (const [a, b, st] of fine) for (let x = a; x <= b; x += st) s.add(+x.toFixed(2)); return [...s].sort((p, q) => p - q); };

// ── materials ──────────────────────────────────────────────────────────────────────────────────────────────────────
// steel side plating (neutral grey, the vertex colour gives the paint): strakes 2.4 m, plates 8 m, welds, faint streaks
const plateTex = () => M.memo('fl_plate', () => M.bake(512, (u, v) => { const su = (u * 1 + (Math.floor(v * 1) % 2) * .5) % 1, seamV = sst(.012, 0, Math.min(v % 1, 1 - v % 1)), seamU = sst(.006, 0, Math.min(su, 1 - su));
  const st = M.pn(u, v, 6, 3), streak = sst(.55, .9, M.vnoise(u * 90, v * 3)) * .1, n = M.pn(u, v, 24, 1);
  const k = .9 + st * .1 - streak - seamV * .4 - seamU * .32 + n * .05; return [k, k, k * 1.01, .5 - seamV * .3 - seamU * .2 + n * .04, .55 + st * .15]; }, { strength: 2, rough: true }));
const hullMat = (key = 'h') => M.memo('fl_hull' + key, () => { const t = plateTex(); return new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 1 }); });
// flight deck: steel plates 2 x 6 m, welds, wet puddles (low roughness), 16 m tile
const deckTex = () => M.memo('fl_deck', () => M.bake(1024, (u, v) => { const X = u * 16, Z = v * 16, row = Math.floor(Z / 2), su = ((X + (row % 2) * 3) / 6) % 1, sv = (Z / 2) % 1;
  const seam = Math.max(sst(.01, 0, Math.min(sv, 1 - sv)), sst(.004, 0, Math.min(su, 1 - su))), tone = .92 + M.hash2(row, Math.floor((X + (row % 2) * 3) / 6)) * .1;
  const wet = sst(.38, .62, M.pn(u, v, 5, 7) * .7 + M.pn(u, v, 17, 2) * .3), n = M.pn(u, v, 40, 4), rust = sst(.6, .85, M.pn(u, v, 9, 11)) * (1 - wet) * .5;
  const tie = (Math.abs(((X + 1) % 4) - 2) < .07 && Math.abs(((Z + 1) % 4) - 2) < .07) ? .6 : 1;
  const k = tone * (1 - seam * .45) * (1 - wet * .3) * tie * (.96 + n * .08); return [k * (.99 + rust * .25), k * (1 - rust * .05), k * (1.02 - rust * .3), .5 + seam * .25 - (tie < 1 ? .2 : 0) + n * .05, .66 - wet * .54 + seam * .1]; }, { strength: 2.2, rough: true }));
const deckMat = (col = '#575d61') => M.memo('fl_deckM' + col, () => { const t = deckTex(); return new THREE.MeshStandardMaterial({ color: col, map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: 1, metalness: .35, envMapIntensity: 1.1 }); });
const woodDeck = () => M.memo('fl_wdeck', () => M.wood({ col: '#857b6b', boards: 10, tile: 2.6, worn: .5, seed: 9 }));
const paintG = hex => M.paint(hex, { rough: .55, coat: .15 });
const blk = () => M.matte('#16171a', .6), gunM = () => M.paint('#5e666c', { rough: .45, coat: .2 }), winM = () => M.matte('#1d2329', .25);
// geometry helpers
const bx = (w, h, d, x, y, z, r = .05) => { const g = G.boxUV(r > 0 ? G.rbox(w, h, d, r, 1) : new THREE.BoxGeometry(w, h, d)); g.translate(x, y, z); return g; };
const cyl = (r0, r1, h, x, y, z, seg = 12, ax = 'y') => { const g = new THREE.CylinderGeometry(r0, r1, h, seg); if (ax === 'x') g.rotateZ(-PI / 2); if (ax === 'z') g.rotateX(PI / 2); g.translate(x, y, z); return g; };
const ell = (rx, rz, h, x, y, z, seg = 20) => { const g = new THREE.CylinderGeometry(1, 1, h, seg); g.scale(rx, 1, rz); g.translate(x, y, z); return g; };
const bar = (a, b, r = .1) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.BoxGeometry(r, r, d.length()); g.lookAt(d); g.translate(...A.clone().add(B).multiplyScalar(.5).toArray()); return g; };
const mesh = (list, mat, sh = true) => { const m = new THREE.Mesh(G.merge(list), mat); m.castShadow = sh; m.receiveShadow = true; return m; };
// gun turret: sloped face, n barrels; barrels toward +X (aft = turned by 180°)
function turret(out, barrels, { x, y, z = 0, L: l, W: w, H: h, bl, sp, aft = false, cal = .45 }) {
  const sg = aft ? -1 : 1, sh = new THREE.Shape([new THREE.Vector2(-l / 2, 0), new THREE.Vector2(l / 2, 0), new THREE.Vector2(l / 2 - h * .55, h), new THREE.Vector2(-l / 2 + h * .2, h)]);
  const g = new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: true, bevelThickness: .08, bevelSize: .08, bevelSegments: 1 }); g.translate(0, 0, -w / 2); if (aft) g.rotateY(PI); g.translate(x, y, z); G.boxUV(g); out.push(g);
  out.push(cyl(w * .48, w * .5, 1.2, x, y - .6, z, 20));                                                            // barbette under the turret
  for (const s of [-1, 1]) out.push(bx(l * .16, h * .22, w * .12, x - sg * l * .1, y + h + h * .08, z + s * w * .3, .03));   // sight hoods on the roof
  out.push(bx(l * .3, .06, w * .5, x - sg * l * .25, y + h + .03, z, .02));                                         // hatch
  for (let i = 0; i < barrels; i++) { const zz = z + (i - (barrels - 1) / 2) * sp; out.push(cyl(cal * .7, cal, bl, x + sg * (l / 2 - h * .3 + bl / 2), y + h * .45, zz, 10, 'x'));
    out.push(cyl(cal * 1.7, cal * 1.9, Math.min(1.4, bl * .12), x + sg * (l / 2 - h * .45), y + h * .45, zz, 10, 'x')); }   // blast bag at the root of the barrel
}
// simple monoplane (tow plane, swarm): nose +X, span ~span
function monoGeo(span = 12, len = 9) {
  const s = span / 12, gs = [];
  const fus = G.lathe([[0, -len * .5], [.45 * s, -len * .45], [.62 * s, -len * .1], [.6 * s, len * .2], [.5 * s, len * .38], [.25 * s, len * .5], [0, len * .52]], 10); fus.rotateZ(-PI / 2); gs.push(fus);
  const wing = new THREE.BoxGeometry(1.9 * s, .16 * s, span); wing.translate(len * .1, -.25 * s, 0); gs.push(wing);
  const tp = new THREE.BoxGeometry(1.1 * s, .1 * s, span * .36); tp.translate(-len * .44, .1 * s, 0); gs.push(tp);
  const fin = new THREE.BoxGeometry(1.2 * s, 1.5 * s, .1 * s); fin.translate(-len * .44, .8 * s, 0); gs.push(fin);
  const can = new THREE.SphereGeometry(.42 * s, 10, 6, 0, PI * 2, 0, PI / 2); can.scale(2.2, .9, 1); can.translate(len * .02, .45 * s, 0); gs.push(can);
  return G.merge(gs.map(g => { g.deleteAttribute('uv'); return g; }));
}

// ── HMS ARK ROYAL ──────────────────────────────────────────────────────────────────────────────────────────────────
export async function carrier(ctx, { lod = 0 } = {}) {
  const group = new THREE.Group(), root = new THREE.Group(); group.add(root); group.name = 'arkRoyal';
  const DY = DIMS.carrier.deckY, DT = .55, HW = 14.65, BOW = DIMS.carrier.deckBow, STERN = -125.8, HB = 14.45, TOP = DY - DT;
  const deckHw = x => x > 106 ? HW * Math.pow(Math.max(0, 1 - ((x - 106) / (BOW - 106)) ** 4), .25) : x < -114 ? HW * Math.pow(Math.max(0, 1 - ((-114 - x) / (-114 - STERN)) ** 4), .25) : HW;
  const deckTop = x => DY - (x < -112 ? 1.4 * ((-112 - x) / (-112 - STERN)) ** 2 : 0);
  const hb = (x, y) => { const s = clamp(y / TOP), Wy = y < 0 ? HB * Math.sqrt(Math.max(0, 1 - (-y / 7.6) ** 4)) : HB;
    const xs = y >= 0 ? 107 + y * .575 : 107 + y * .5, Lb = y >= 0 ? lerp(70, 21, s ** .9) : 70 - y * 2, bowF = 1 - (1 - clamp((xs - x) / Lb)) ** 2.2;
    const xe = y < 0 ? -100 - y * 1.4 : -100 - Math.min(y, 4), Ls = y < 0 ? 30 - y * 3 : lerp(30, 3, clamp(y / 6)), sternF = 1 - (1 - clamp((x - xe) / Ls)) ** 2;
    return Wy * bowF * sternF; };
  const hullC = lin('#8b959c'), boot = lin('#1e2023'), anti = lin('#5b3428');
  const bands = (a, b) => b <= -.4 ? anti : a >= -.4 && b <= .8 ? boot : hullC;
  const xs = stations(-104, 118, [[-104, -88, 1], [92, 118, 1]]);
  const { side } = loft({ xs, levels: [-7, -5.5, -4, -2.5, -1.2, -.4, .8, 2.5, 4.5, 7, 9.5, 12, 14.5, 16, TOP], hb, deckY: () => TOP, bands });
  const hull = new THREE.Mesh(side, hullMat()); hull.castShadow = hull.receiveShadow = true; root.add(hull);
  // flight deck: a slab with its own plan (rounded corners), round-down at the stern, side edge
  { const A = new Acc(), dx = stations(STERN, BOW, [[STERN, -110, .7], [104, BOW, .5]]);
    for (let i = 0; i < dx.length - 1; i++) { const a = dx[i], b = dx[i + 1], ha = deckHw(a), hbb = deckHw(b), ya = deckTop(a), yb = deckTop(b);
      A.quad([a, ya, -ha], [a, ya, ha], [b, yb, hbb], [b, yb, -hbb], [[a / 16, -ha / 16], [a / 16, ha / 16], [b / 16, hbb / 16], [b / 16, -hbb / 16]], W1, [0, 1, 0]);
      for (const s of [1, -1]) A.quad([a, ya, s * ha], [b, yb, s * hbb], [b, yb - DT, s * hbb], [a, ya - DT, s * ha], [[0, 0], [1, 0], [1, .1], [0, .1]], [.8, .8, .8], [0, 0, s]);
      A.quad([a, ya - DT, -ha], [a, ya - DT, ha], [b, yb - DT, hbb], [b, yb - DT, -hbb], [[0, 0], [1, 0], [1, 1], [0, 1]], [.55, .55, .55], [0, -1, 0]); }
    const ends = (x, s) => { const h = deckHw(x), y = deckTop(x); if (h > .01) A.quad([x, y, -h], [x, y, h], [x, y - DT, h], [x, y - DT, -h], [[0, 0], [1, 0], [1, .1], [0, .1]], [.8, .8, .8], [s, 0, 0]); };
    ends(dx[0], -1); ends(dx[dx.length - 1], 1);
    const d = new THREE.Mesh(A.geo(), deckMat()); d.castShadow = d.receiveShadow = true; root.add(d); }
  // deck markings (white lines), lifts, arrester wires
  { const A = new Acc(), wc = [.86, .87, .84], y = DY + .012, ln = (x0, x1, z0, z1) => A.quad([x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0], [[0, 0], [0, 1], [1, 1], [1, 0]], wc, [0, 1, 0]);
    for (let x = -108; x < 104; x += 8) ln(x, x + 4.5, -.18, .18);
    for (const s of [-1, 1]) ln(-110, 104, s * 13.3 - .15, s * 13.3 + .15);
    for (const x of [96, -96]) ln(x - .2, x + .2, -12, 12);
    root.add(new THREE.Mesh(A.geo(), M.memo('fl_line', () => new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: .45, envMapIntensity: .8 }))));
    const lg = []; for (const [x, z, l, w] of [[72, 0, 13.7, 9.8], [-6, -3.6, 13.7, 7.8], [-62, -3.6, 13.7, 7.8]]) { for (const s of [-1, 1]) { lg.push(bx(l + .2, .03, .12, x, DY + .01, z + s * w / 2, 0)); lg.push(bx(.12, .03, w, x + s * l / 2, DY + .01, z, 0)); } }
    root.add(mesh(lg, M.matte('#2b2e31', .5), false));
    const wg = []; for (let x = -98; x <= -50; x += 6) { wg.push(cyl(.035, .035, 25, x, DY + .14, 0, 6, 'z')); for (const s of [-1, 1]) wg.push(bx(.5, .35, .4, x, DY + .17, s * 12.8)); }
    root.add(mesh(wg, M.iron(.35), false)); }
  // island with the funnel on the starboard side, tripod, bridge
  const isl = [], islD = [], islB = [];
  { const z = 12.4; isl.push(bx(38.5, 3.2, 4.6, 9.75, DY + 1.6, z + .1), bx(12, 3, 5, 20, DY + 4.7, z), bx(9.5, 2.6, 5.6, 20.6, DY + 7.5, z), bx(7.5, .7, 5.4, 21.2, DY + 9.15, z));
    islD.push(bx(9.6, .7, 5.65, 20.6, DY + 7.9, z, .02));                                                         // bridge windows
    isl.push(ell(6.4, 2.5, 14, 1.5, DY + 3 + 7, z, 28)); islB.push(ell(6.5, 2.6, 1.4, 1.5, DY + 3 + 14 - .7, z, 28));   // funnel and black cap
    isl.push(bar([11.6, DY + 3, z], [11.6, DY + 23, z], .55), bar([8.4, DY + 3, z - 1.4], [11.4, DY + 13, z], .4), bar([8.4, DY + 3, z + 1.4], [11.4, DY + 13, z], .4));
    isl.push(bx(.3, .3, 6, 11.6, DY + 19, z, 0), bx(3, 1.4, 3, 11.6, DY + 13.6, z), cyl(.5, .5, .8, 14.5, DY + 10, z + 2.4, 10), cyl(.5, .5, .8, 14.5, DY + 10, z - 2.4, 10));
    if (lod === 0) { for (let x = 17; x <= 25; x += .9) isl.push(bx(.05, 1, .05, x, DY + 10, z + 2.7, 0), bx(.05, 1, .05, x, DY + 10, z - 2.7, 0)); isl.push(bx(8.2, .05, .05, 21, DY + 10.5, z + 2.7, 0), bx(8.2, .05, .05, 21, DY + 10.5, z - 2.7, 0)); } }
  root.add(mesh(isl, paintG('#8d969c')), mesh(islD, winM(), false), mesh(islB, blk()));
  // sponsons at the corners with twin 4.5" turrets, pom-poms on the deck edge and on the island
  { const sp = [], gun = [], pp = [];
    for (const xc of [80, -78]) for (const s of [-1, 1]) { const z0 = s * (HB + 1.6); sp.push(bx(18, .6, 3.6, xc, 12.9, z0), bx(18, 1.6, 2.4, xc, 11.9, s * (HB + .9)));
      for (const dx of [-4.5, 4.5]) turret(gun, 2, { x: xc + dx, y: 13.2, z: s * (HB + 2.1), L: 4.2, W: 3.6, H: 2.1, bl: 4.6, sp: 1.1, aft: xc < 0, cal: .14 }); }
    const pom = (x, y, z) => { pp.push(cyl(1.7, 1.7, .3, x, y, z, 14), bx(2.2, 1.2, 2.4, x - .3, y + .8, z)); for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) gun.push(cyl(.06, .07, 2.4, x + 1.6, y + 1.0 + r * .32, z - .5 + c * .33, 6, 'x')); };
    for (const [x, s] of [[40, -1], [-40, -1], [36, 1], [-24, 1]]) { sp.push(bx(5, .5, 3.4, x, DY - .8, s * (HW + 1.5))); pom(x, DY - .4, s * (HW + 1.6)); }
    pom(27.4, DY + 3.35, 12.4); pom(-7.4, DY + 3.35, 12.4);
    root.add(mesh(sp, paintG('#7f888f')), mesh(gun, gunM()), mesh(pp, paintG('#8d969c'))); }
  // catwalks with handrails along the deck edges, brackets under the flight-deck overhang at the bow, stern under the overhang
  { const cw = [], rl = [], br = [];
    for (const s of [-1, 1]) { const segs = s > 0 ? [[-100, -11], [30.5, 104]] : [[-100, 104]];
      for (const [a, b] of segs) { cw.push(bx(b - a, .12, 1.3, (a + b) / 2, DY - .9, s * (HW + .65), 0));
        if (lod === 0) { for (let x = a; x <= b; x += 2) rl.push(bx(.05, 1.0, .05, x, DY - .4, s * (HW + 1.28), 0)); rl.push(bx(b - a, .05, .05, (a + b) / 2, DY + .1, s * (HW + 1.28), 0), bx(b - a, .04, .04, (a + b) / 2, DY - .4, s * (HW + 1.28), 0)); } } }
    if (lod === 0) { const fr = []; for (let x = 104; x < BOW - .2; x += .9) for (const s of [-1, 1]) { const h = deckHw(x) - .25; fr.push(bx(.05, 1, .05, x, DY + .5, s * h, 0)); }
      for (let x = 104; x < BOW - .3; x += .6) for (const s of [-1, 1]) { const a = deckHw(x) - .25, b = deckHw(x + .6) - .25; fr.push(bar([x, DY + 1, s * a], [x + .6, DY + 1, s * b], .045)); }
      const zf = deckHw(BOW - .3) - .25; fr.push(bar([BOW - .3, DY + 1, -zf], [BOW - .3, DY + 1, zf], .045)); rl.push(...fr); }
    for (const x of [106, 110, 113]) for (const s of [-1, 1]) { const h = hb(x, TOP - 2); br.push(bar([x, TOP - 3.2, s * h], [x, TOP - .1, s * (deckHw(x) - .4)], .35)); }
    br.push(bx(10, 8.4, 22, -108, 13.2, 0), bar([-118, 9, -9], [-118, TOP, -9], .6), bar([-118, 9, 9], [-118, TOP, 9], .6), bx(16, .5, 20, -110, 9, 0));
    root.add(mesh(cw, M.matte('#4a4f53', .6)), mesh(br, paintG('#7a848b'))); if (rl.length) root.add(mesh(rl, M.matte('#2a2d30', .5), false)); }
  // portholes in the side, anchors at the bow
  { const pg = new THREE.CircleGeometry(.24, 10), mm = []; for (const s of [-1, 1]) for (const y of [3.4, 5.8, 10.4]) for (let x = -84; x <= 94; x += 3.2) { if (y > 9 && Math.abs(Math.abs(x) - 79) < 10) continue; const h = hb(x, y); if (h < 5) continue;
      const m = new THREE.Matrix4().makeRotationY(s > 0 ? 0 : PI); m.setPosition(x, y, s * (h + .03)); mm.push(m); }
    const im = new THREE.InstancedMesh(pg, winM(), mm.length); mm.forEach((m, i) => im.setMatrixAt(i, m)); root.add(im);
    const an = []; for (const s of [-1, 1]) { const h = hb(101, 9.5); an.push(bx(.9, 3.2, .4, 101, 8, s * (h + .25)), bx(2.4, .5, .5, 101, 6.4, s * (h + .3)), cyl(.7, .7, .3, 101.6, 10.3, s * (h + .05), 12, 'z')); }
    root.add(mesh(an, blk())); }
  const anchors = { deckBow: V(BOW, DY, 0), bowWL: V(107, 0, 0), island: V(9, DY, 12.4), funnel: V(1.5, DY + 17, 12.4), spots: [60, 38, 16, -6, -28].map(x => V(x, DY, 0)) };
  let wetK = 0;
  return { group, root, anchors, DIMS: DIMS.carrier, set({ pitch = 0, heave = 0, roll = 0, wet } = {}) { root.position.y = heave; root.rotation.set(roll, 0, pitch, 'YZX');
    if (wet != null && wet !== wetK) { wetK = wet; const m = deckMat(); m.roughness = 1 - .45 * wet; m.envMapIntensity = 1.1 + wet; } } };
}

// ── BRITISH BATTLESHIPS: KING GEORGE V and RODNEY ──────────────────────────────────────────────────────────────────
export async function battleship(ctx, { kind = 'kgv', lod = 0, smoke = true } = {}) {
  const K = kind === 'rodney', group = new THREE.Group(); group.name = K ? 'rodney' : 'kgv';
  const Lh = K ? 216.4 : 227.1, HB = K ? 16.15 : 15.7, KEEL = K ? -9.1 : -9.9, xF = Lh / 2 - 2, xA = -Lh / 2 + 1;
  const deckY = x => K ? 7.6 + 2.0 * sst(20, xF, x) : 7.3 + 1.5 * sst(15, xF, x);
  const hb = (x, y) => { const top = deckY(x), s = clamp(y / top), Wy = y < 0 ? HB * Math.sqrt(Math.max(0, 1 - (-y / (-KEEL + .4)) ** 4)) : HB * (1 - .03 * s);
    const xs = xF + y * (y > 0 ? .45 : .2), Lb = y >= 0 ? lerp(62, 38, s) : 62 - y * 2, bowF = 1 - (1 - clamp((xs - x) / Lb)) ** 2;
    const xe = y < 0 ? xA + 8 - y * .8 : xA, Ls = y < 0 ? 40 : lerp(30, 14, s), sternF = 1 - (1 - clamp((x - xe + .6) / Ls)) ** 1.8;
    return Wy * bowF * Math.max(y > 1.5 ? .55 : 0, sternF) * (x < xA + .5 && y < 1.5 ? 0 : 1); };
  const hullC = lin('#858e95'), boot = lin('#1e2023'), anti = lin('#5b3428');
  const xs = stations(xA, xF + 6, [[xA, xA + 12, 1], [xF - 10, xF + 6, 1]]);
  const { side, deck } = loft({ xs, levels: [KEEL, -7, -5, -3, -1.2, -.4, .8, 2.6, 4.6, 6.4], hb, deckY, bands: (a, b) => b <= -.4 ? anti : a >= -.4 && b <= .8 ? boot : hullC });
  const hm = new THREE.Mesh(side, hullMat('b')); hm.castShadow = hm.receiveShadow = true; group.add(hm);
  const dm = new THREE.Mesh(deck, woodDeck()); dm.receiveShadow = true; group.add(dm);
  const sup = [], dark = [], cap = [], gun = [], tops = [], turr = [], d = deckY;
  if (!K) {   // KGV: quadruple A turret, twin B above it, quadruple Y aft, bridge, two funnels with hangars and the catapult between them, tripod masts
    turret(gun, 4, { x: 64, y: d(64) + 1.3, L: 12.5, W: 11.5, H: 3.4, bl: 15, sp: 2.2, cal: .5 }); turr.push(V(64, d(64) + 1.3, 0));
    turret(gun, 2, { x: 47, y: d(47) + 4.4, L: 10.5, W: 9.6, H: 3.2, bl: 15, sp: 2.4, cal: .5 }); turr.push(V(47, d(47) + 4.4, 0)); sup.push(cyl(5, 5, 4.4, 47, d(47) + 2.2, 0, 22));
    turret(gun, 4, { x: -70, y: d(-70) + 1.3, L: 12.5, W: 11.5, H: 3.4, bl: 15, sp: 2.2, aft: true, cal: .5 }); turr.push(V(-70, d(-70) + 1.3, 0));
    const y0 = d(25); sup.push(bx(24, 5.5, 17, 26, y0 + 2.75, 0, .2), bx(13, 5, 12, 29, y0 + 8, 0, .15), bx(10, 4, 10, 30, y0 + 12.5, 0, .15), bx(7, 2.4, 8, 31, y0 + 15.7, 0, .1), bx(4.5, 2.4, 4.5, 30.5, y0 + 18.1, 0, .1));
    dark.push(bx(10.1, .6, 10.1, 30, y0 + 13.5, 0, .02), bx(14, .4, 2, 30.5, y0 + 18.3, 0, .02));
    sup.push(bar([24, y0 + 9, 0], [24, y0 + 33, 0], .7), bar([21, y0 + 9, -3], [23.8, y0 + 22, 0], .45), bar([21, y0 + 9, 3], [23.8, y0 + 22, 0], .45), bx(.3, .3, 8, 24, y0 + 29, 0, 0));
    for (const [x, rx] of [[6, 4.4], [-24, 4.4]]) { sup.push(ell(rx, 3.1, 13, x, d(x) + 5.5 + 6.5, 0, 22)); cap.push(ell(rx + .1, 3.2, 1.2, x, d(x) + 5.5 + 12.6, 0, 22)); tops.push(V(x, d(x) + 19.3, 0)); sup.push(bx(rx * 2 + 4, 5.5, 13, x, d(x) + 2.75, 0, .15)); }
    sup.push(bx(9, 5, 5, -14, d(-14) + 2.5, 7.5, .1), bx(9, 5, 5, -14, d(-14) + 2.5, -7.5, .1), bx(18, .5, 1.4, -9, d(-9) + 5.3, 0, 0));
    sup.push(bar([-36, d(-36) + 5, 0], [-36, d(-36) + 28, 0], .55), bar([-39, d(-36) + 5, -2.5], [-36.2, d(-36) + 18, 0], .4), bar([-39, d(-36) + 5, 2.5], [-36.2, d(-36) + 18, 0], .4));
    sup.push(bx(18, 5, 13, -44, d(-44) + 2.5, 0, .15), bx(6, 3, 6, -47, d(-44) + 6.4, 0, .1));
    for (const [x, lvl] of [[19, 2.2], [11, 4.6], [-34, 4.6], [-42, 2.2]]) for (const s of [-1, 1]) turret(gun, 2, { x, y: d(x) + lvl, z: s * 10.5, L: 5, W: 4.2, H: 2.2, bl: 6.4, sp: 1.2, aft: x < 0, cal: .17 });
  } else {    // RODNEY: three triple turrets forward (B above A, X behind B, lower), tower bridge, one funnel, 6" turrets aft
    for (const [x, lv] of [[74, 1.4], [58, 6.0], [42, 1.6]]) { turret(gun, 3, { x, y: d(x) + lv, L: 14, W: 13, H: 3.8, bl: 17, sp: 3.2, cal: .55 }); turr.push(V(x, d(x) + lv, 0)); if (lv > 3) sup.push(cyl(5.8, 5.8, lv, x, d(x) + lv / 2, 0, 22)); }
    const y0 = d(24); sup.push(bx(18, 7, 16, 23, y0 + 3.5, 0, .2), bx(14, 8, 13, 23, y0 + 11, 0, .2), bx(11, 7, 11, 22.5, y0 + 18.5, 0, .15), bx(9, 4, 9.5, 22, y0 + 24, 0, .12), bx(5, 2.6, 5, 22, y0 + 27.3, 0, .1));
    dark.push(bx(11.1, .7, 11.1, 22.5, y0 + 20.5, 0, .02), bx(9.1, .5, 9.6, 22, y0 + 24.5, 0, .02), bx(13, .4, 2, 22, y0 + 27.5, 0, .02));
    sup.push(ell(5.2, 3.6, 12, 4, d(4) + 7 + 6, 0, 22), bx(14, 7, 12, 6, d(6) + 3.5, 0, .15)); cap.push(ell(5.3, 3.7, 1.2, 4, d(4) + 7 + 11.6, 0, 22)); tops.push(V(4, d(4) + 19.4, 0));
    sup.push(bar([-12, d(-12) + 3, 0], [-12, d(-12) + 30, 0], .5), bx(.3, .3, 7, -12, d(-12) + 25, 0, 0), bx(40, 3.2, 10, -30, d(-30) + 1.6, 0, .12), bx(8, 3, 7, -20, d(-20) + 4.5, 0, .1));
    for (const x of [-26, -38, -50]) for (const s of [-1, 1]) turret(gun, 2, { x, y: d(x) + 1.6, z: s * 10.8, L: 6, W: 5, H: 2.4, bl: 7.5, sp: 1.4, aft: true, cal: .2 });
  }
  if (lod === 0) { const rl = []; for (const s of [-1, 1]) for (let x = xA + 3; x < xF - 6; x += 2.5) { const h = hb(x, d(x) - .05); if (h > 2) rl.push(bx(.05, 1, .05, x, d(x) + .5, s * (h - .2), 0)); } if (rl.length) group.add(mesh(rl, M.matte('#3a3f44'), false)); }
  group.add(mesh(sup, paintG(K ? '#959ea4' : '#929ba1')), mesh(gun, gunM()), mesh(cap, blk()));
  if (dark.length) group.add(mesh(dark, winM(), false));
  // funnel smoke (kit/steam plume in world coordinates: set() moves it with the ship)
  const plumes = [];
  if (smoke) { const { plume } = await import('../kit/steam.js'); for (const [i, p] of tops.entries()) plumes.push(plume(ctx, { pos: p.toArray(), dir: [-9, 3.2, 0], n: 64, life: 22, r0: 2.6, r1: 24, spread: 1.8, wind: [-.6, .3, .5],
    lit: [.30, .29, .28], dark: [.04, .04, .05], dens: 1.0, back: .6, seed: 11 + i * 7 + (K ? 3 : 0) })); }
  const tmp = V(), q = new THREE.Quaternion();
  return { group, plumes, anchors: { funnels: tops, turrets: turr }, DIMS: DIMS[kind], set({ t, smoke: sk } = {}) {
    group.updateMatrixWorld(true); group.getWorldQuaternion(q);
    plumes.forEach((p, i) => { tmp.copy(tops[i]).applyMatrix4(group.matrixWorld); p.U.uPos.value.copy(tmp); p.U.uDir.value.set(-9, 3.2, 0).applyQuaternion(q); if (sk != null) p.U.uDens.value = 1.0 * sk; p.mesh.visible = group.visible && sk !== 0; }); } };
}

// ── HMS HOOD (silhouette for the horizon) ────────────────────────────────────────────────────────────────────────────
export async function hood(ctx, { lod = 1 } = {}) {
  const group = new THREE.Group(); group.name = 'hood';
  const xF = 129, xA = -130, HB = 15.9;
  const deckY = x => x > -26 ? 8.4 + 1.8 * sst(40, xF, x) : 5.8;
  const hb = (x, y) => { const s = clamp(y / deckY(x)), Wy = y < 0 ? HB * Math.sqrt(Math.max(0, 1 - (-y / 10.2) ** 4)) : HB;
    const xs = xF + y * .35, Lb = y >= 0 ? lerp(70, 45, s) : 70, bowF = 1 - (1 - clamp((xs - x) / Lb)) ** 2, sternF = 1 - (1 - clamp((x - xA + .5) / lerp(45, 22, s))) ** 1.6; return Wy * bowF * Math.max(y > 1 ? .5 : 0, sternF); };
  const hc = lin('#8a939a'), xs = stations(xA, xF + 4, [[-28, -24, .5]]);
  const { side, deck } = loft({ xs, levels: [-9.8, -6, -3, -.4, .8, 3, 5.6], hb, deckY, bands: (a, b) => b <= .8 && a >= -.4 ? lin('#1e2023') : b <= -.4 ? lin('#5b3428') : hc });
  group.add(new THREE.Mesh(side, hullMat('hd')), new THREE.Mesh(deck, M.matte('#8a8274', .9)));
  const sup = [], gun = [], cap = [], d = deckY;
  for (const [x, lv, aft] of [[82, 1.2, false], [66, 4.6, false], [-62, 4.6, true], [-80, 1.2, true]]) { turret(gun, 2, { x, y: d(x) + lv, L: 11, W: 10, H: 3.3, bl: 15, sp: 2.6, aft, cal: .5 }); if (lv > 3) sup.push(cyl(5, 5, lv, x, d(x) + lv / 2, 0, 18)); }
  const y0 = d(40); sup.push(bx(16, 6, 15, 42, y0 + 3, 0, .2), bx(10, 6, 10, 40, y0 + 9, 0, .15), bx(6, 3, 6, 40, y0 + 13.5, 0, .1));
  sup.push(bar([33, y0 + 4, 0], [33, y0 + 36, 0], .9), bar([29, y0 + 4, -3.5], [32.8, y0 + 24, 0], .6), bar([29, y0 + 4, 3.5], [32.8, y0 + 24, 0], .6), bx(6, 3.4, 6, 33, y0 + 26, 0, .1));
  for (const x of [16, -6]) { sup.push(ell(4.8, 3.2, 12, x, d(x) + 4 + 6, 0, 18)); cap.push(ell(4.9, 3.3, 1, x, d(x) + 4 + 11.6, 0, 18)); }
  sup.push(bx(46, 4, 20, 5, d(5) + 2, 0, .2), bar([-38, 6, 0], [-38, 32, 0], .6), bar([-41, 6, -2.5], [-38.2, 20, 0], .45), bar([-41, 6, 2.5], [-38.2, 20, 0], .45), bx(10, 3.4, 9, -40, 7.5, 0, .1));
  group.add(mesh(sup, paintG('#949da3')), mesh(gun, gunM()), mesh(cap, blk()));
  return { group, anchors: { funnels: [V(16, 22.4, 0), V(-6, 22.4, 0)] }, DIMS: DIMS.hood, set() { } };
}

// ── COAST with a morning haze band, and a SWARM of aircraft ─────────────────────────────────────────────────────────
export async function coast(ctx, { x0 = 0 } = {}) {
  const group = new THREE.Group(); group.name = 'coast'; const X0 = x0;
  const g = new THREE.PlaneGeometry(3200, 16000, 64, 160); g.rotateX(-PI / 2); g.translate(X0 + 1500, 0, 0);
  const p = g.attributes.position, col = [], c1 = lin('#7d9068'), c2 = lin('#5f7653'), sand = lin('#e6dcc4');
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = x - X0, n = M.fbm(z / 700, x / 700, 4), r = M.fbm(z / 230 + 5, x / 230, 3);
    const y = d < 0 ? -6 : -1 + sst(0, 60, d) * 6 + sst(60, 1100, d) * (40 + 120 * n + 30 * r); p.setY(i, y); col.push(...(y < 6 ? sand : M.mixc(c1, c2, r))); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const land = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, envMapIntensity: .5 })); land.receiveShadow = true; group.add(land);
  // pale morning band: a light ribbon of haze along the water in front of the hills (additive, keeps the target alpha)
  const rg = new THREE.PlaneGeometry(16000, 70, 1, 1); rg.rotateY(PI / 2); rg.translate(X0 + 30, 30, 0);
  const rm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(1.0, .93, .82) }, uK: { value: .55 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uCol; uniform float uK; varying vec2 vUv; void main(){ float a = smoothstep(0., .25, vUv.y) * pow(1. - vUv.y, 2.) * smoothstep(0., .1, vUv.x) * smoothstep(1., .9, vUv.x); gl_FragColor = vec4(uCol * a * uK, 1.); }' });
  rm.blending = THREE.CustomBlending; rm.blendSrc = THREE.OneFactor; rm.blendDst = THREE.OneFactor; rm.blendSrcAlpha = THREE.ZeroFactor; rm.blendDstAlpha = THREE.OneFactor;
  group.add(new THREE.Mesh(rg, rm));
  return { group, set({ glow } = {}) { if (glow != null) rm.uniforms.uK.value = glow; } };
}
export async function swarm(ctx, n = 10, { coastX = 0 } = {}) {
  const group = new THREE.Group(); group.name = 'swarm'; const R = M.rng(4242), P = [];
  for (let i = 0; i < n; i++) P.push({ c: V(coastX + 250 + R() * 500, 300 + R() * 260, (R() - .5) * 1600), r: 260 + R() * 420, w: (70 + R() * 25) / 1, ph: R() * PI * 2, dir: R() < .5 ? 1 : -1, bank: .35 + R() * .2 });
  const im = new THREE.InstancedMesh(monoGeo(11, 8.8), M.matte('#353b42', .6), n); im.frustumCulled = false; group.add(im);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YZX'), s = V(1.6, 1.6, 1.6);
  const set = ({ t = 0 } = {}) => { P.forEach((o, i) => { const a = o.ph + o.dir * t * o.w / o.r, pos = V(o.c.x + o.r * Math.cos(a), o.c.y + 8 * Math.sin(a * 2), o.c.z - o.r * Math.sin(a));
    e.set(-o.dir * o.bank, a + o.dir * PI / 2, 0); q.setFromEuler(e); m.compose(pos, q, s); im.setMatrixAt(i, m); }); im.instanceMatrix.needsUpdate = true; };
  set({ t: 0 }); return { group, set };
}

// ── TOW PLANE with a RED TARGET SLEEVE ─────────────────────────────────────────────────────────────────────────────
export async function towTarget(ctx) {
  const group = new THREE.Group(); group.name = 'towTarget';
  const planeX = 46, plane = new THREE.Group(); plane.position.x = planeX; group.add(plane);
  const pm = new THREE.Mesh(monoGeo(13, 10), M.paint('#b9bec2', { rough: .4, coat: .3 })); pm.castShadow = true; plane.add(pm);
  const prop = new THREE.Mesh(new THREE.CircleGeometry(1.4, 24), new THREE.MeshBasicMaterial({ color: '#202225', transparent: true, opacity: .25, side: THREE.DoubleSide, depthWrite: false })); prop.rotation.y = PI / 2; prop.position.x = 5.3; plane.add(prop);
  const sleeve = new THREE.Group(); group.add(sleeve);
  const sg = G.lathe([[.62, 3], [.6, 2], [.52, 0], [.42, -2], [.34, -3.2]], 22); sg.rotateZ(-PI / 2); const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: '#e0262a', roughness: .7, side: THREE.DoubleSide })); sm.castShadow = true; sleeve.add(sm);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.62, .05, 6, 24), M.steel(.4)); ring.rotation.y = PI / 2; ring.position.x = 3; sleeve.add(ring);
  const bridle = []; for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4; bridle.push([[3, .62 * Math.sin(a), .62 * Math.cos(a)], [5.2, 0, 0]]); }
  sleeve.add(mesh(bridle.map(([a, b]) => bar(a, b, .025)), M.matte('#2a2a2a'), false));
  const line = new THREE.Mesh(new THREE.BufferGeometry(), M.matte('#2a2a2a', .6)); group.add(line);
  const set = ({ t = 0 } = {}) => { sleeve.rotation.set(.12 * Math.sin(t * 4.1), .05 * Math.sin(t * 2.7), .06 * Math.sin(t * 3.3 + 1)); prop.rotation.x = t * 40;
    plane.position.y = .4 * Math.sin(t * .8); const pts = []; for (let i = 0; i <= 12; i++) { const s = i / 12; pts.push([lerp(5.2, planeX - 4.6, s), lerp(0, plane.position.y, s) - 2.2 * 4 * s * (1 - s), 0]); }
    line.geometry.dispose(); line.geometry = G.tube(pts, .03, 4); };
  set({ t: 0 });
  return { group, set, anchors: { target: V(0, 0, 0), plane: V(planeX, 0, 0) } };
}

// ── FIGHTER MADE OF LIGHT (additive glow) ───────────────────────────────────────────────────────────────────────────
export async function ghost(ctx) {
  const group = new THREE.Group(); group.name = 'ghost';
  const gs = [], fus = G.lathe([[0, -4.6], [.18, -4.4], [.42, -2.5], [.6, -.2], [.62, 1.2], [.52, 3.2], [.36, 4.2], [0, 4.55]], 20); fus.rotateZ(-PI / 2); gs.push(fus);
  const wsh = new THREE.Shape(); wsh.moveTo(-.2, 0); wsh.bezierCurveTo(-.4, 2.5, -.9, 4.6, -1.2, 5.1); wsh.lineTo(-1.9, 5.1); wsh.bezierCurveTo(-2.2, 3.5, -2.3, 1.5, -2.2, 0); wsh.lineTo(-.2, 0);
  for (const s of [1, -1]) { const w = new THREE.ExtrudeGeometry(wsh, { depth: .16, bevelEnabled: false }); w.rotateX(PI / 2); if (s < 0) w.scale(1, 1, -1); w.translate(1.2, -.35, 0); gs.push(w); }
  const tsh = new THREE.Shape(); tsh.moveTo(0, 0); tsh.lineTo(-.4, 1.7); tsh.lineTo(-1.2, 1.7); tsh.lineTo(-1.3, 0); tsh.lineTo(0, 0);
  for (const s of [1, -1]) { const t = new THREE.ExtrudeGeometry(tsh, { depth: .08, bevelEnabled: false }); t.rotateX(PI / 2); if (s < 0) t.scale(1, 1, -1); t.translate(-3.2, .15, 0); gs.push(t); }
  const fin = new THREE.ExtrudeGeometry(tsh, { depth: .08, bevelEnabled: false }); fin.scale(1.1, 1, 1); fin.translate(-3.25, .25, -.04); gs.push(fin);
  const can = new THREE.SphereGeometry(.42, 14, 8, 0, PI * 2, 0, PI / 2); can.scale(2.4, .95, 1); can.translate(.3, .5, 0); gs.push(can);
  const geo = G.merge(gs.map(g => { if (g.attributes.uv) g.deleteAttribute('uv'); return g; }));
  const U = { uCol: { value: new THREE.Color('#9fd6ff') }, uK: { value: 1 } };
  const mk = (side, k) => { const m = new THREE.ShaderMaterial({ uniforms: { ...U, uS: { value: k } }, transparent: true, depthWrite: false, side,
      vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform vec3 uCol; uniform float uK, uS; varying vec3 vN, vV; void main(){ float f = 1. - abs(dot(normalize(vN), normalize(vV))); float a = (.18 + 1.6 * pow(f, 2.2)) * uS; gl_FragColor = vec4(uCol * a * uK, 1.); }' });
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.OneFactor; m.blendDst = THREE.OneFactor; m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneFactor; return m; };
  const body = new THREE.Mesh(geo, mk(THREE.DoubleSide, 1)), halo = new THREE.Mesh(geo, mk(THREE.BackSide, .35)); halo.scale.setScalar(1.06); body.renderOrder = halo.renderOrder = 8; group.add(halo, body);
  const prop = new THREE.Mesh(new THREE.CircleGeometry(1.5, 28), mk(THREE.DoubleSide, .25)); prop.rotation.y = PI / 2; prop.position.x = 4.6; group.add(prop);
  return { group, set({ k } = {}) { if (k != null) { body.material.uniforms.uK.value = k; halo.material.uniforms.uK.value = k; prop.material.uniforms.uK.value = k; group.visible = k > .001; } } };
}

export async function build(ctx, { what = 'carrier', ...o } = {}) {
  if (what === 'kgv' || what === 'rodney') return battleship(ctx, { ...o, kind: what });
  return ({ carrier, hood, coast, swarm: (c, p) => swarm(c, p.n, p), towTarget, ghost })[what](ctx, o);
}

// ── demo ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), SEA = await import('../sets/sea.js'), B = await import('./bismarck.js');
  const W = await SEA.world(ctx, 'sea_day', { sky: false, center: [0, 0], half: 150, sunDist: 600, near: .3 }), sea = W.sea, sc = ctx.scene;
  const car = await carrier(ctx), kgv = await battleship(ctx, { kind: 'kgv' }), rod = await battleship(ctx, { kind: 'rodney' }), hd = await hood(ctx);
  const bis = await B.build(ctx, { lod: 1 }), tow = await towTarget(ctx), gh = await ghost(ctx), cst = await coast(ctx, { x0: 2600 }), sw = await swarm(ctx, 10, { coastX: 2600 });
  const row = new THREE.Group(), ships = [car, kgv, rod, hd], extra = [bis, tow, gh, cst, sw]; ships.forEach(s => row.add(s.group)); sc.add(row); for (const o of extra) sc.add(o.group);
  const at = (s, x, z, y = 0) => { s.group.visible = true; s.group.position.set(x, y, z); s.group.rotation.set(0, 0, 0); };
  const lineup = () => ships.forEach((s, i) => at(s, 0, (i - 1.5) * 75));
  const only = (...list) => ships.forEach(s => { s.group.visible = list.includes(s); });
  lineup(); row.rotation.y = PI / 2; row.updateMatrixWorld(true);                                               // sheet pose: bows to the north, starboard sides to the morning sun
  const box = new THREE.Box3().setFromObject(row); box.min.y = 0;
  const SH = { cx: 0, cz: 0, half: 150, dist: 600, bias: -.0006, normalBias: .12 };
  const views = [
    { pos: [185, 15, 52], look: [98, 11, 0], fov: 45, state: 'sea_grey', shadow: SH, set: () => { only(car); at(car, 0, 0); car.set({ wet: .6 }); } },
    { pos: [177.522, 35.78, 49.041], look: [111.962, 17, .051], fov: 47.89, state: 'sea_storm', shadow: SH, set: () => { only(car); at(car, 0, 0); car.set({ pitch: .071, wet: 1 }); } },
    { pos: [-550, 105, 12], look: [500, 0, 0], fov: 47.89, state: 'sea_grey', shadow: SH, set: () => { only(kgv, rod, car); at(kgv, 0, -45); at(rod, -140, 55); at(car, 2080, 260);
      bis.group.visible = true; bis.group.position.set(2500, 0, 0); } },
    { pos: [0, 210, 5200], look: [0, 210, 0], fov: 5.6, state: 'sea_day', shadow: { ...SH, half: 300, dist: 1200 }, set: () => { sea.group.visible = false; ctx.setRange(10, 2e4); kgv.set({ smoke: 0 }); rod.set({ smoke: 0 });
      ships.forEach((s, i) => at(s, 0, 0, 80 * i + 20)); bis.group.visible = tow.group.visible = true; bis.group.position.set(0, 340, 0); tow.group.position.set(-60, 410, 0);
      gh.group.position.set(40, 410, 0); gh.group.scale.setScalar(2); gh.set({ k: 1 }); } },
    { pos: [-640.2, 85, 70], look: [500, -90, -40], fov: 40.9, state: 'sea_grey', shadow: SH, set: () => { only(); bis.group.visible = cst.group.visible = sw.group.visible = true; bis.group.position.set(0, 0, 0); } },
    { pos: [-16, 147.5, 13], look: [22, 150.5, 0], fov: 45, state: 'sea_day', set: () => { only(); tow.group.visible = true; tow.group.position.set(0, 150, 0); } },
    { pos: [12, 41.5, 14], look: [-.5, 40, 0], fov: 45, state: 'sea_storm', set: () => { only(); gh.group.position.set(0, 40, 0); gh.group.scale.setScalar(1); gh.set({ k: 1 }); } },
  ];
  const S = await showcase(ctx, row, { state: 'sea_day', front: '-z', ground: false, figure: false, box, strip: ['sea_grey', 'sea_storm', 'sea_dawn'], views,
    onView: (i, v) => { sea.clear(); sea.set({ state: v.state }); sea.group.visible = true; ctx.setRange(.3, 2e5); lineup(); row.rotation.y = i < 4 ? PI / 2 : 0; car.set({ wet: 0, pitch: 0 }); kgv.set({ smoke: 1 }); rod.set({ smoke: 1 });
      for (const o of extra) o.group.visible = false; } });
  for (const v of S.views.slice(4, 7)) { v.pos = [-v.pos[2], v.pos[1], v.pos[0]]; v.look = [-v.look[2], v.look[1], v.look[0]]; }   // strip: bows east, the camera turned with the ships
  return { ...S, update(t) { S.update(t); kgv.set({ t }); rod.set({ t }); sw.set({ t }); tow.set({ t }); } };
}
