// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/bismarck.js: hero battleship Bismarck (as in May 1941), modelled entirely in code: clipper bow and cruiser stern from measured profiles, riveted plating, teak deck,
// four 38 cm turrets (Anton, Bruno, Caesar, Dora), 15 cm, 10.5 cm and 3.7 cm secondary guns, conning tower, tower mast with rangefinders and radar, funnel, catapult and hangar,
// cranes and boats, railings, portholes, anchors and chains, and the underwater body (skeg, shafts, three propellers, two rudders).
// Units: metres. Local frame: bow +X, starboard +Z, Y up, origin = middle of the length overall on the waterline (y = 0). Length 251 m, beam 36 m, draught 9.6 m.
// build(ctx, { lod = 0, seed = 1, starboardDirector = true }) → { group, root, set(o), anchors, turrets, props, rudders, DIMS, halfB, deckY, lod }   (group is NOT added to the scene)
//   lod 0 hero (railings, portholes, rivets, streaks; closer than ~600 m), 1 from ~600 m, 2 on the horizon. seed = layout of the streaks and portholes.
//   starboardDirector false leaves an empty bolted ring on the starboard director wing (for a film that mounts its own hero device there).
//   set({ t, turret: [4], elev: [4], recoil: [4] 0-1, heel, trim, rudder, jam 0-1, props, wet 0-1 }): whatever is not passed keeps its last value
//     turret[i] positive = barrels to starboard (+Z); 0 = forward turrets toward the bow, aft turrets toward the stern. elev positive = barrels up (rad). recoil 0-1 = barrels slide back 1.3 m.
//     heel positive = list to starboard, trim positive = bow up (rad). rudder positive = trailing edges to starboard (the ship turns to starboard).
//     jam 0-1 = the port rudder jammed 12° to port and bent (torpedo hit). props = propeller phase (rad). wet = wet sheen (storm: darker, glossier paint).
//   anchors: Vector3 in the group frame, recomputed by set() (turrets, heel, rudders): turrets[i] = { pivot, muzzles: [left (-z of the turret), right (+z)] }, funnel, bow, bowWL (stem at the
//     waterline), stern, rudders [port, starboard], props [centre, starboard, port], flak [14: 8 x 10.5 cm + 6 x 3.7 cm], aa (forward starboard 10.5 cm), wing { x0, x1, z0, z1, y } (starboard
//     director wing, a stage for close shots), domeBase (base of the starboard director), rail (height of the wing handrail), crewRail / crewDirector (standing spots on the wing: by the outer rail, by the director)
//   DIMS: len, lenWL, beam, deck, deckBow, deckStern, draught, bowX, sternX, turretX [4], turretY [4], barrel, L1 / L2 (superstructure deck heights), funnelTop, foretop, mastTop, prop, wingY
//   halfB(x, y) = half beam of the hull at section x and height y; deckY(x, z) = height of the deck (with camber).
// Paint: grey hull, superstructure a shade lighter, black boot-top at the waterline, red-brown bottom, teak deck. No flags, no emblems, no lettering, no camouflage stripes.
// Materials: satin paint (clearcoat) with baked plate / rivet / weld textures in metres (UV per triangle), the ship catches rim light on its edges; the sea of sets/sea.js reflects it.
// Shadows: use a ship-scale shadow map (world/states_sea.js SH_SEA_SHIP: half 150, sun 600 m away).
// demo(ctx): the ship on the open sea of sets/sea.js, light states of world/states_sea.js (?lod=1|2 for the lower levels of detail)
//   t = 0-3 sheet (sea_day, bow to the north: bow three-quarter, starboard side, stern three-quarter, high three-quarter), 4-6 light strip (sea_grey, sea_storm, sea_dawn; bow east)
//   reference views of the before/after board (ship at the origin; 12 and 13 with the ship turned to yaw .876 / 1.276): 7 bow three-quarter from port, 8 high stern three-quarter from starboard, 9 straight down from 700 m,
//     10 head-on with a long lens, 11 stern below the waterline without the sea (propellers and rudders), 12 low view along the starboard bow (sea_day, forward guns raised),
//     13 starboard director wing looking aft (sea_dawn, jammed rudder), 14 the tower mast from the wing (sea_storm, wet)
//   feature views: 15 under way in a storm, broadside trained to starboard, wet, bow wave and wake; 16 under water at the stern (sea_under): jammed and bent port rudder,
//     propellers, bubbles; 17 dawn, listing 7° with the jammed rudder, circling (circle wake)
import * as THREE from 'three';
import { ConvexGeometry } from 'three/addons/geometries/ConvexGeometry.js';
import * as M from '../kit/mat.js';
const { G } = M, PI = Math.PI, PAL = { teak: '#d9b98a' }, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hsh = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

export const DIMS = { len: 251, lenWL: 241.6, beam: 36, deck: 7.0, deckBow: 12.4, deckStern: 7.6, draught: 9.6, bowX: 125.5, sternX: -125.5,
  turretX: [78, 58, -58, -78], turretY: [9.25, 11.9, 11.2, 8.3], barrel: 19.6, L1: 9.9, L2: 12.7, funnelTop: 25.35, foretop: 35.2, mastTop: 46, prop: 4.7, wingY: 26 };

// ── HULL: profiles (measured from the middle of the length overall) ──────────────────────────────────────────────────────────────────────
function mono(tab) {   // smooth monotone cubic through points [[x, y], ...]
  const n = tab.length, xs = tab.map(p => p[0]), ys = tab.map(p => p[1]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) { if (!d[i]) { m[i] = m[i + 1] = 0; continue; } const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b; if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; } }
  return x => { if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]); if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]); let i = 0; while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
const CAMB = .3;                                                                                    // deck camber at the centre line
const stemX = mono([[-9.6, 106], [-9.0, 111], [-7.8, 114.6], [-6, 117.0], [-3.5, 119.3], [0, 121.0], [4, 122.4], [8, 123.9], [12.6, 125.6]]);   // clipper bow
const sternX0 = mono([[-3.6, -113.2], [-2.5, -116.8], [-1.2, -119.3], [0, -120.6], [2.5, -122.9], [5, -124.5], [8, -125.6]]);              // cruiser stern
const sternX = y => sternX0(Math.max(y, -3.6));
const sheer = x => x > 25 ? 7.0 + 5.4 * Math.pow((x - 25) / 100.5, 2.3) : x < -55 ? 7.0 + .6 * ((-55 - x) / 70.5) ** 2 : 7.0;
const keelY = x => -9.6 + 6.0 * sst(-68, -112, x);
const sectP = x => x > 0 ? lerp(7, 1.7, sst(38, 116, x)) : lerp(7, 2.0, sst(-42, -108, x));
// half beam of the hull at height y in the section x (starboard)
export function halfB(x, y) {
  const xb = stemX(y), xa = sternX(y); if (x >= xb || x <= xa) return 0;
  const up = clamp(y / 12.4), dn = clamp(-y / 9.6), dns = sst(0, 3, -y);
  const Lf = y >= 0 ? lerp(80, 63, up) : lerp(80, 90, dn), ef = y >= 0 ? lerp(1.0, .84, up) : lerp(1.0, 1.15, dn);
  const ff = Math.pow(Math.sin(clamp((xb - x) / Lf) * PI / 2), ef);
  const La = y >= 0 ? lerp(46, 34, clamp(y / 7.6)) : lerp(46, 64, dn), ua = clamp((x - xa) / La);
  const fa = lerp(Math.sqrt(1 - (1 - ua) ** 2), Math.pow(Math.sin(ua * PI / 2), lerp(.7, 1.1, dn)), dns);
  let w = 18 * ff * fa;
  if (y < 0) { const yk = keelY(x), eta = clamp((y - yk) / (-yk)), p = sectP(x); w *= Math.pow(1 - Math.pow(1 - eta, p), 1 / p); }
  return w;
}
const hbDeck = x => halfB(x, sheer(x));
export const deckY = (x, z = 0) => { const hb = Math.max(.1, hbDeck(x)); return sheer(x) + CAMB * (1 - Math.min(1, (z / hb) ** 2)); };
const bottomAt = (x, z) => { for (let y = -9.6; y < 6; y += .05) if (halfB(x, y) >= Math.abs(z)) return y; return 6; };   // bottom of the hull above the point (x, z)
const hullPt = (x, y, s = 1) => { const z = halfB(x, y), e = .06, dx = (halfB(x + e, y) - halfB(x - e, y)) / (2 * e), dy = (halfB(x, y + e) - halfB(x, y - e)) / (2 * e);
  return { p: V(x, y, z * s), n: V(-dx, -dy, 1).normalize().multiply(V(1, 1, s)) }; };

const ROWS = [
  { f: [0, .006, .016, .03, .05, .075, .105, .14, .19, .26, .35, .46, .58, .72, .86, 1], b: [-1, -.5, 0, .4, .8], g: [0, .1, .22, .36, .5, .64, .77, .87, .94, .98, 1] },
  { f: [0, .016, .05, .105, .19, .35, .58, .86, 1], b: [-1, 0, .8], g: [0, .3, .6, .85, 1] },
  { f: [0, .05, .2, .6, 1], b: [-1, .8], g: [0, .5, 1] }];
function colsRef(lod) { const out = [], dm = [2.2, 4.5, 16][lod], de = [.5, 1.6, 7][lod]; let x = -125.5;
  while (x < 125.5 - de * .5) { out.push(x); const e = Math.min(x + 125.5, 125.5 - x); x += lerp(de, dm, sst(3, 32, e)); } out.push(125.5); return out; }
const mapX = (xr, xa, xb) => xr > 60 ? 60 + (xr - 60) * (xb - 60) / 65.5 : xr < -50 ? -50 + (xr + 50) * (xa + 50) / -75.5 : xr;
function hullGeo(lod) {
  const R = ROWS[lod], cols = colsRef(lod);
  const rows = [...R.f.map(f => x => { const yk = keelY(x); return yk + f * (-1 - yk); }), ...R.b.slice(1).map(v => () => v), ...R.g.slice(1).map(g => x => .8 + g * (sheer(x) - .8))];
  const b0 = R.f.length - 1, b1 = b0 + R.b.length - 1;
  const grid = rows.map(yf => { let xb = 121, xa = -120; for (let i = 0; i < 16; i++) { xb = stemX(yf(xb)); xa = sternX(yf(xa)); }
    return cols.map(xr => { const x = mapX(xr, xa, xb), y = yf(x); return [x, y, halfB(x, y)]; }); });
  const arc = grid.map(() => new Float32Array(cols.length));
  for (let r = 1; r < grid.length; r++) for (let c = 0; c < cols.length; c++) { const a = grid[r - 1][c], b = grid[r][c]; arc[r][c] = arc[r - 1][c] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  const mk = (r0, r1) => { const nr = r1 - r0 + 1, nc = cols.length, pos = new Float32Array(nr * nc * 6), uv = new Float32Array(nr * nc * 4), idx = [];
    for (let s = 0; s < 2; s++) { const sg = s ? -1 : 1, o = s * nr * nc;
      for (let r = 0; r < nr; r++) for (let c = 0; c < nc; c++) { const p = grid[r0 + r][c], i = o + r * nc + c; pos[i * 3] = p[0]; pos[i * 3 + 1] = p[1]; pos[i * 3 + 2] = p[2] * sg; uv[i * 2] = p[0]; uv[i * 2 + 1] = arc[r0 + r][c]; }
      for (let r = 0; r < nr - 1; r++) for (let c = 0; c < nc - 1; c++) { const a = o + r * nc + c, b = a + 1, d = a + nc, e = d + 1; if (s) idx.push(a, e, b, a, d, e); else idx.push(a, b, e, a, e, d); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  return { red: mk(0, b0), boot: mk(b0, b1), grey: mk(b1, rows.length - 1), top: grid[rows.length - 1] };
}
function deckGeo(top, lod) {   // teak deck with camber (UV: u = z, v = x in metres) + a steel edge strip
  const nz = [14, 6, 2][lod], nc = top.length, pos = [], uv = [], idx = [], ep = [], ei = [];
  for (let c = 0; c < nc; c++) { const [x, y, hb] = top[c]; for (let k = 0; k <= nz; k++) { const s = -1 + 2 * k / nz, z = s * hb * .975; pos.push(x, y + CAMB * (1 - s * s * .95), z); uv.push(z, x); } }
  for (let c = 0; c < nc - 1; c++) for (let k = 0; k < nz; k++) { const a = c * (nz + 1) + k, b = a + nz + 1; idx.push(a, a + 1, b + 1, a, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  for (const sg of [1, -1]) { const o = ep.length / 3;   // edge strip: inner edge, outer edge, underside
    for (let c = 0; c < nc; c++) { const [x, y, hb] = top[c]; ep.push(x, y + CAMB * .05 + .025, sg * hb * .962, x, y + .03, sg * (hb + .025), x, y - .14, sg * (hb + .025)); }
    for (let c = 0; c < nc - 1; c++) for (let k = 0; k < 2; k++) { const a = o + c * 3 + k, b = a + 3; if (sg > 0) ei.push(a, a + 1, b + 1, a, b + 1, b); else ei.push(a, b + 1, a + 1, a, b, b + 1); } }
  const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(ep.length / 3 * 2), 2)); e.setIndex(ei); e.computeVertexNormals();
  return { teak: g, edge: e };
}

// ── TEXTURES (baked once) ───────────────────────────────────────────────────────────────────────────────────────────────
function plateTex() { return M.memo('bisPlate2', () => M.bake(1024, (u, v) => {    // plating of the superstructure, turrets and steel decks: 4 m tile, plates 2 x 1.33 m, rows of rivets on both sides of the seams, dished plates
  const pv = v * 3, row = Math.floor(pv), fv = pv - row, pu = u * 2 + (row % 2) * .5, col = Math.floor(pu), fu = pu - col;
  const du = Math.min(fu, 1 - fu) * 2, dv = Math.min(fv, 1 - fv) * 1.333, d = Math.min(du, dv), n = M.pn(u, v, 4, 3);
  const rv = (dd, along) => { if (dd < .02 || dd > .062) return 0; const k = along / .095, fr = k - Math.floor(k), r = Math.hypot((dd - .041) / .0135, (fr - .5) * .095 / .0135); return r < 1 ? Math.sqrt(1 - r * r) : 0; };
  const riv = Math.max(rv(du, v * 4), rv(dv, u * 4)), seam = 1 - sst(.003, .011, d);
  const h = .5 - .12 * Math.sin(PI * fu) * Math.sin(PI * fv) - .32 * seam + .42 * riv;
  const tone = (.91 + hsh(col % 2, row) * .07 + n * .03) * (1 - .3 * seam) * (1 + riv * .12); return [tone, tone, tone * 1.01, h, .5 + n * .1 + seam * .25 - riv * .1]; }, { strength: 3.0, rough: true })); }
function hullTex() { return M.memo('bisHull2', () => M.bake(1024, (u, v) => {     // hull plating: 9.6 m tile, strakes 2.4 m, butts 4.8 m, welds, a slight waviness of the plates between the frames (0.8 m) that catches the light
  const pv = v * 4, row = Math.floor(pv), fv = pv - row, pu = u * 2 + (row % 2) * .5, col = Math.floor(pu), fu = pu - col;
  const d = Math.min(Math.min(fu, 1 - fu) * 4.8, Math.min(fv, 1 - fv) * 2.4), n = M.pn(u, v, 4, 7), fr = (u * 12) % 1, rib = Math.sin(PI * fr);
  const h = .5 - .07 * Math.sin(PI * fv) * rib - .05 * Math.sin(PI * fu) * Math.sin(PI * fv) + .2 * (1 - sst(0, .012, d)) - .12 * sst(.012, .03, d) * (1 - sst(.03, .05, d));
  const tone = (.93 + hsh(col % 2, row) * .05 + n * .03) * (1 - .12 * (1 - sst(.004, .02, d))); return [tone, tone, tone * 1.01, h, .5 + n * .1]; }, { strength: 2.4, rough: true })); }
function teakTex() { return M.memo('bisTeak', () => { const base = M.rgb(PAL.teak); return M.bake(1024, (u, v) => {   // teak: tile 1.8 m across (12 planks) x 7.2 m along, two butt joints per plank
  const bu = u * 12, bi = Math.floor(bu) % 12, f = bu - Math.floor(bu), jo = hsh(bi, 7), w = ((v - jo) % 1 + 1) % 1, seg = Math.floor(w * 2), dj = Math.min(Math.abs(w - .5), w, 1 - w);
  const g1 = M.vnoise(bu * 5 + bi * 13, v * 70), g2 = M.vnoise(bu * 23 + bi * 3, v * 160), gr = g1 * .6 + g2 * .4, big = M.pn(u, v, 3, 5);
  const tone = (.8 + hsh(bi * 3 + seg, 3) * .3) * (.86 + gr * .22) * (.92 + big * .12), caulk = Math.min(f, 1 - f) < .045, joint = dj < .0022;
  const k = caulk ? .22 : joint ? .45 : 1, gy = (base[0] + base[1] + base[2]) / 3, bs = [lerp(base[0], gy, .42) * 1.06, lerp(base[1], gy, .42) * 1.06, lerp(base[2], gy, .42) * 1.04]; const c = [bs[0] * tone * k, bs[1] * tone * k * .99, bs[2] * tone * k * .97];
  return [c[0], c[1], c[2], .6 + gr * .12 - (caulk ? .45 : 0) - (joint ? .25 : 0), caulk ? .9 : .74 + gr * .12]; }, { strength: 2.6, rough: true }); }); }

function mats(lod) {
  const rep = (t, a, b) => { if (!t) return null; const c = t.clone(); c.needsUpdate = true; c.repeat.set(1 / a, 1 / b); return c; };
  const pt = plateTex(), ht = hullTex(), tk = teakTex();
  const std = (col, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: .58, metalness: 0, envMapIntensity: 1, ...o });
  const sat = (col, o = {}) => new THREE.MeshPhysicalMaterial({ color: col, roughness: .58, metalness: 0, envMapIntensity: 1, clearcoat: .2, clearcoatRoughness: .42, ...o });   // satin paint
  const plate = (col, rough = .58, k = 1, tile = 4) => sat(col, lod < 2 ? { map: rep(pt.map, tile, tile), normalMap: rep(pt.normalMap, tile, tile), roughnessMap: rep(pt.roughnessMap, tile, tile), roughness: rough * 1.7, normalScale: new THREE.Vector2(k, k) } : { roughness: rough });
  const m = {
    hull: sat('#737b83', lod < 2 ? { map: rep(ht.map, 9.6, 9.6), normalMap: rep(ht.normalMap, 9.6, 9.6), roughnessMap: rep(ht.roughnessMap, 9.6, 9.6), roughness: 1.0, normalScale: new THREE.Vector2(.7, .7) } : {}),
    boot: std('#1c1d20', { roughness: .5 }),
    red: std('#74322a', lod < 2 ? { map: rep(ht.map, 9.6, 9.6), normalMap: rep(ht.normalMap, 9.6, 9.6), roughness: .72, normalScale: new THREE.Vector2(.6, .6) } : { roughness: .72 }),
    sup: plate('#8c949c', .56, 1.15), deckSteel: plate('#555c63', .66, 1.1), floor: plate('#5c636a', .62, 1.5, 3), gun: sat('#878f97', { roughness: .4 }),
    teak: std('#ffffff', lod < 2 ? { map: rep(tk.map, 1.8, 7.2), normalMap: rep(tk.normalMap, 1.8, 7.2), roughnessMap: rep(tk.roughnessMap, 1.8, 7.2), roughness: 1, normalScale: new THREE.Vector2(.8, .8) } : { color: PAL.teak, roughness: .8 }),
    dark: std('#3b3f45', { roughness: .5, metalness: .3 }), black: std('#0b0c0e', { roughness: .85 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#1b232b', roughness: .07, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, envMapIntensity: 1.7 }),
    brass: std('#c79245', { metalness: 1, roughness: .3, envMapIntensity: 1.3 }), canvas: std('#8b8d86', { roughness: .95 }),
    wire: std('#8c949b', { roughness: .45, metalness: .3 }), port: std('#ffffff', { vertexColors: true, roughness: .35 }),
  };
  for (const k in m) { m[k].userData.r0 = m[k].roughness; m[k].userData.c0 = m[k].color.clone(); }
  return m;
}

// UV in metres per triangle: vertical faces u = horizontal tangent, v = y; horizontal faces u = x, v = z (no mixed projection on curved faces = no streaks)
function faceUV(g0) { if (g0.userData.uv && g0.attributes.uv) return g0; const g = g0.index ? g0.toNonIndexed() : g0, p = g.attributes.position, n = p.count, uv = new Float32Array(n * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), N = new THREE.Vector3(), T1 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < n; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); N.crossVectors(e1.subVectors(b, a), e2.subVectors(c, a));
    const hz = Math.abs(N.y) > .7 * N.length() || N.lengthSq() < 1e-14; if (!hz) T1.crossVectors(UP, N).normalize();
    for (let k = 0; k < 3; k++) { const v = k ? (k === 1 ? b : c) : a; uv[(i + k) * 2] = hz ? v.x : v.dot(T1); uv[(i + k) * 2 + 1] = hz ? v.z : v.y; } }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.uv = true; return g; }
const MG = list => { const r = G.merge(list); if (!r) console.error('MERGEFAIL ' + new Error().stack.split('\n')[2] + ' ' + list.map(g => Object.keys(g.attributes).join('+')).join(' | ').slice(0, 300)); return r; };
let SEGK = 1, LODG = 0;                                                                                                        // set by build() from lod
const sg = (n, lo = 5) => Math.max(lo, Math.round(n * SEGK));
const SPH = (r, w, h, ...a) => { const g = new THREE.SphereGeometry(r, sg(w, 6), sg(h, 3), ...a), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * PI * r, uv.getY(i) * PI * r); g.userData.uv = true; return g; };
// ── SHAPE HELPERS ───────────────────────────────────────────────────────────────────────────────────────────────────────
const blk = (x0, x1, y0, y1, z0, z1, r = .04) => (LODG ? new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0) : G.rbox(x1 - x0, y1 - y0, z1 - z0, r, 1)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const cyl = (r0, r1, y0, y1, x, z, seg = 16, sx = 1, zParam = 1) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, sg(seg)).scale(sx, 1, zParam), p = g.attributes.position, nr = g.attributes.normal, uv = g.attributes.uv, R = (r0 + r1) / 2 * (sx + zParam) / 2;
  for (let i = 0; i < p.count; i++) { if (Math.abs(nr.getY(i)) > .5) uv.setXY(i, p.getX(i), p.getZ(i)); else uv.setXY(i, uv.getX(i) * 2 * PI * R, p.getY(i)); } g.userData.uv = true; return g.translate(x, (y0 + y1) / 2, z); };
const rod = (a, b, r, seg = 6, r2 = r) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r2, r, d.length(), sg(seg, 3), 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); const c = A.add(B).multiplyScalar(.5); return g.translate(c.x, c.y, c.z); };
const mz = g0 => { const g = g0.index ? g0.toNonIndexed() : g0.clone(); g.userData = { ...g0.userData }; g.scale(1, 1, -1); for (const k of ['position', 'normal', 'uv']) { const at = g.attributes[k]; if (!at) continue; const s = at.itemSize, a = at.array;
  for (let i = 0; i < at.count; i += 3) for (let c = 0; c < s; c++) { const t = a[(i + 1) * s + c]; a[(i + 1) * s + c] = a[(i + 2) * s + c]; a[(i + 2) * s + c] = t; } } return g; };
function rr(x0, x1, z0, z1, rf = .3, rb = .3, n = 4) { n = sg(n, 1); const p = [], arc = (cx, cz, r, a0) => { if (r < .01) { p.push([cx, cz]); return; } for (let i = 0; i <= n; i++) { const a = a0 + i / n * PI / 2; p.push([cx + r * Math.cos(a), cz + r * Math.sin(a)]); } };
  arc(x1 - rf, z1 - rf, rf, 0); arc(x0 + rb, z1 - rb, rb, PI / 2); arc(x0 + rb, z0 + rb, rb, PI); arc(x1 - rf, z0 + rf, rf, 3 * PI / 2); return p; }
const oval = (cx, cz, rx, rz, n = 32) => (n = sg(n, 8), 0) || Array.from({ length: n }, (_, i) => [cx + rx * Math.cos(i / n * PI * 2), cz + rz * Math.sin(i / n * PI * 2)]);
const cham = (x0, x1, z0, z1, c) => [[x1, z0 + c * .4], [x1, z1 - c], [x1 - c, z1], [x0 + c * .4, z1], [x0, z1 - c * .4], [x0, z0 + c * .4], [x0 + c * .4, z0], [x1 - c * .4, z0]];
function slab(pts, y0, y1, bev = .04) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))), b = LODG ? 0 : Math.min(bev, (y1 - y0) * .3);
  const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(.002, y1 - y0 - 2 * b), bevelEnabled: b > .001, bevelThickness: b, bevelSize: b, bevelSegments: 1, curveSegments: 4 });
  g.rotateX(PI / 2); g.translate(0, y1 - b, 0); return g; }
const winAlong = (pts, y0, y1, keep, step = 1.15) => { const out = [];   // windows along an outline (CCW in the x-z plane), only where keep(x, z)
  for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz); if (l < .3) continue; const n = Math.max(1, Math.round(l / step)), nx = dz / l, nz = -dx / l;
    for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = a[0] + dx * t + nx * .03, z = a[1] + dz * t + nz * .03; if (!keep(x, z)) continue;
      out.push(new THREE.BoxGeometry(l / n * .8, y1 - y0, .06).rotateY(Math.atan2(-dz, dx)).translate(x, (y0 + y1) / 2, z)); } } return out; };

// ── TURRETS AND GUNS ─────────────────────────────────────────────────────────────────────────────────────────────────────────
// 38 cm (S = 1) and 15 cm (S = { x, y, z } scale): angular turret with a sloped face, rangefinder ears at the rear sides. Pivot = turret floor on the training axis, barrels +X.
function turretGeo(lod, S = { x: 1, y: 1, z: 1 }, big = true) {
  const T = (x, y, z) => V(x * S.x, y * S.y, z * S.z), pts = [], sp = (x, y, z) => pts.push(T(x, y, z), T(x, y, -z));
  sp(5.4, .05, 3.9); sp(2.8, .05, 5.2); sp(-8.6, .05, 5.2); sp(3.95, 3.0, 3.7); sp(1.6, 3.0, 5.2); sp(1.0, 3.3, 5.2); sp(1.45, 3.5, 3.6); sp(.55, 3.5, 5.0); sp(-8.4, 3.5, 5.0); sp(-8.6, 3.3, 5.2);
  const body = [new ConvexGeometry(pts)], black = [], bags = [], bar = [], bore = [];
  const ear = new ConvexGeometry([[-4.4, 1.5, 5.1], [-4.4, 2.7, 5.1], [-5.0, 1.4, 6.45], [-5.0, 2.8, 6.45], [-7.7, 1.4, 6.45], [-7.7, 2.8, 6.45], [-7.7, 1.3, 5.1], [-7.7, 2.9, 5.1]].map(p => T(...p)));
  body.push(ear, mz(ear));
  const sc = g => g.scale(S.x, S.y, S.z);
  if (lod === 0) {
    for (const z of [-1, 1]) { black.push(sc(new THREE.BoxGeometry(.08, .4, .55).rotateY(-.42 * z).translate(-4.68, 2.08, z * 5.85)));                 // rangefinder window
      body.push(sc(G.rbox(.9, .55, .7, .06, 1).translate(.6, 3.75, z * 2.9))); }                                                                    // periscope hoods
    body.push(sc(G.rbox(1.4, .5, 1.2, .08, 1).translate(-6.6, 3.72, -2.6)), sc(G.rbox(.9, .08, .9, .02, 1).translate(-5.2, 3.54, 2.6)), sc(G.rbox(.9, .08, .9, .02, 1).translate(-7.3, 3.54, .9)));
    for (const [x, z] of [[-5.0, 1.3], [-5.0, -1.3], [-7.7, 3.5]]) body.push(sc(new THREE.CylinderGeometry(.13, .15, .42, 10).translate(x, 3.71, z)), sc(SPH(.27, 12, 5, 0, PI * 2, 0, PI / 2).scale(1, .55, 1).translate(x, 3.9, z)));   // mushroom vents
    if (big) { const bt = new THREE.CylinderGeometry(.03, .04, .04, 6), pts2 = [];                                                           // bolts of the armour plates
      for (const x of [-6.1, -3.9, -1.6]) for (const o of [-.13, .13]) for (let z = -4.75; z <= 4.76; z += .3) pts2.push([x + o, 3.555, z]);
      for (let x = -8.15; x <= .35; x += .34) for (const z of [-4.78, 4.78]) pts2.push([x, 3.52, z]); for (let z = -4.6; z <= 4.61; z += .34) pts2.push([-8.2, 3.52, z]);
      for (let z = -3.3; z <= 3.31; z += .3) pts2.push([1.2, 3.52, z]);
      body.push(MG(pts2.map(q => bt.clone().translate(...q)))); }
    for (const x of [-6.1, -3.9, -1.6]) body.push(sc(G.rbox(.12, .04, 9.9, .015, 1).translate(x, 3.52, 0)));                                     // seam straps on the roof
    body.push(sc(G.rbox(.08, 1.8, 1.0, .02, 1).translate(-8.63, 1.25, 2.6)));                                                                    // rear door
    for (let y = .45; y < 3.4; y += .32) body.push(sc(new THREE.CylinderGeometry(.025, .025, .55, 5).rotateX(PI / 2).translate(-8.76, y, -1.2)));  // ladder
    for (const z of [-1.48, -.92]) body.push(sc(new THREE.CylinderGeometry(.03, .03, 3.3, 5).translate(-8.74, 1.75, z)));
    for (const x of [-8, -2]) for (const z of [-1, 1]) body.push(sc(new THREE.TorusGeometry(.12, .035, 4, 8).rotateY(PI / 2).translate(x, 3.6, z * 4.4))); // lifting eyes
  }
  const gz = 1.65 * S.z, tr = V(2.4 * S.x, 1.75 * S.y, 0), F = big ? 1 : .42, L_ = big ? 1 : .43;
  for (const z of [-gz, gz]) black.push(new THREE.BoxGeometry(.25 * S.x, 2.3 * S.y, 1.15 * S.z).rotateZ(.457).translate(4.62 * S.x, 1.75 * S.y, z));   // gun ports
  const prof = [[0, -2.0], [.64, -2.0], [.67, -1.0], [.65, 2.4], [.6, 4], [.53, 9], [.46, 14.3], [.43, 16.25], [.51, 16.55], [.51, 17.2], [.22, 17.2]].filter((p, i) => lod < 2 || [0, 1, 3, 7, 9].includes(i)).map(([r, y]) => [r * F, y * L_]);
  const seg = [24, 12, 4][lod];
  for (const z of [-gz, gz]) { bar.push(G.lathe(prof, seg).rotateZ(-PI / 2).translate(0, 0, z));
    if (lod === 0) bore.push(new THREE.CircleGeometry(.2 * F, 12).rotateY(PI / 2).translate(17.21 * L_, 0, z));
    if (lod < 2) { const bg = G.lathe([[1.1, 1.85], [1.08, 2.15], [.98, 2.75], [.78, 3.3], [.68, 3.5]].map(([r, y]) => [r * F, y * L_ * (big ? 1 : 1.6)]), lod ? 12 : 28), p = bg.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), zz = p.getZ(i), a = Math.atan2(zz, x), k = 1 + .045 * Math.sin(a * 11) * sst(1.9, 2.4, y / (L_ * (big ? 1 : 1.6))); p.setXYZ(i, x * k, y, zz * k); }
      bg.computeVertexNormals(); bags.push(bg.rotateZ(-PI / 2).translate(0, 0, z)); } }
  const muzzles = [V(17.2 * L_, 0, -gz), V(17.2 * L_, 0, gz)];
  return { body: MG(body.map(g => faceUV(g))), black: black.length ? MG(black.map(g => faceUV(g))) : null, bags: bags.length ? MG(bags) : null,
    bar: MG(bar), bore: bore.length ? MG(bore) : null, tr, muzzles };
}
// 10.5 cm twin mount in a shield (origin = shield floor), barrels +X; returns geometries by material
function aa105(lod) {
  const S = [], K = [], Gn = [];
  S.push(cyl(.95, .95, 0, .8, 0, 0, 16));
  S.push(slab([[-1.5, -1.55], [.2, -1.6], ...Array.from({ length: 9 }, (_, i) => { const a = -PI / 2 + i / 8 * PI; return [.2 + 1.6 * Math.cos(a), 1.6 * Math.sin(a)]; }), [.2, 1.6], [-1.5, 1.55]], .8, 2.75, .05));
  for (const z of [-.48, .48]) { K.push(new THREE.BoxGeometry(.2, .55, .3).translate(1.78, 1.85, z)); Gn.push(rod([1.5, 1.85, z], [7.5, 1.85, z], .115, lod ? 6 : 10, .085)); if (lod === 0) Gn.push(rod([7.2, 1.85, z], [7.55, 1.85, z], .1, 10)); }
  if (lod === 0) { S.push(G.rbox(.5, .7, .06, .02, 1).translate(-1.53, 1.6, -.6)); S.push(blk(-.6, .4, 2.75, 2.95, -.5, .5, .05)); }
  return { S, K, Gn };
}
function flak37(lod) { const S = []; S.push(cyl(.35, .4, 0, .9, 0, 0, 10), blk(-.5, .6, .9, 1.4, -.45, .45, .04)); for (const z of [-.2, .2]) S.push(rod([.4, 1.2, z], [3.0, 1.2, z], .05, 6, .04));
  if (lod === 0) S.push(G.rbox(.05, .8, 1.4, .02, 1).translate(.7, 1.3, 0)); return S; }
// spherical fire-control director (dome with rangefinder arms)
function sl8(x, y, z) { return [cyl(1.5, 1.5, y, y + .7, x, z, 24), SPH(1.85, 24, 12, 0, PI * 2, 0, PI / 2).scale(1, .92, 1).translate(x, y + .7, z), rod([x, y + 1.3, z - 2.2], [x, y + 1.3, z + 2.2], .22, 10)]; }

// ── SHIP'S BOATS, ANCHOR ───────────────────────────────────────────────────────────────────────────────────────────────────
function boat(x, y, z, len, bm, cover = true) { const S = [SPH(1, 20, 8, 0, PI * 2, PI / 2, PI / 2).scale(len / 2, 1.25, bm / 2).translate(x, y + 1.25, z), cyl(1, 1, y + 1.2, y + 1.36, x, z, 20, len / 2 * .99, bm / 2 * .99)],
  C = cover ? [SPH(1, 16, 6, 0, PI * 2, 0, PI / 2).scale(len / 2 * .86, .5, bm / 2 * .86).translate(x, y + 1.32, z)] : [], D = [blk(x - len * .3, x - len * .3 + .4, y - .3, y + .5, z - bm * .4, z + bm * .4), blk(x + len * .25, x + len * .25 + .4, y - .3, y + .5, z - bm * .4, z + bm * .4)];
  return { S, C, D }; }
function anchorGeo() { return MG([blk(-.18, .18, -1.6, 1.0, -.16, .16, .05), blk(-1.1, 1.1, -1.75, -1.25, -.2, .2, .08), rod([-1.0, -1.5, 0], [-.85, -.6, 0], .2, 6, .1), rod([1.0, -1.5, 0], [.85, -.6, 0], .2, 6, .1), new THREE.TorusGeometry(.25, .07, 6, 10).translate(0, 1.2, 0)].map(g => faceUV(g))); }

// ── BUILD ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function build(ctx, { lod = 0, seed = 1, starboardDirector = true } = {}) {
  const group = new THREE.Group(), root = new THREE.Group(); group.add(root); group.name = 'bismarck';
  SEGK = [1, .5, .25][lod]; LODG = lod; const m = mats(lod), D0 = lod === 0, D1 = lod < 2;
  const P = { sup: [], deckSteel: [], floor: [], gun: [], dark: [], black: [], glass: [], canvas: [], red: [], wire: [], brass: [] };
  const add = (k, g, sym = false) => { if (!g) return; const list = Array.isArray(g) ? g : [g]; for (const x of list) { const u = faceUV(x); P[k].push(u); if (sym) P[k].push(mz(u)); } };
  const stan = [], ports = [], strk = [];                       // stanchions (x, y, z), portholes [position, normal, diameter], streaks [point, normal, width, length]
  const railPath = (pts, { h = 1.05, step = 1.6, wires = 3, posts = true, pipe = false } = {}) => {   // railing along a polyline [[x, y, z]...]; pipe = tubular (wings, bridges)
    let acc = step; const post = p => { if (pipe) P.sup.push(faceUV(cyl(.034, .034, p.y, p.y + h, p.x, p.z, 8)), faceUV(cyl(.07, .07, p.y, p.y + .04, p.x, p.z, 8))); else stan.push(p); };
    for (let i = 0; i < pts.length - 1; i++) { const a = V(...pts[i]), b = V(...pts[i + 1]), l = a.distanceTo(b);
      if (posts && D0) { while (acc <= l) { post(a.clone().lerp(b, acc / l)); acc += step; } acc -= l; }
      if (D0) for (let k = 1; k <= wires; k++) { const y = h * k / wires; P[pipe ? 'sup' : 'wire'].push(faceUV(rod([a.x, a.y + y, a.z], [b.x, b.y + y, b.z], pipe ? (k === wires ? .036 : .024) : (k === wires ? .028 : .012), pipe ? 8 : 4))); } }
    if (posts && D0) post(V(...pts[pts.length - 1])); };
  const rail2 = (pts2, y, o) => railPath(pts2.map(([x, z]) => [x, y, z]), o);
  const L1 = DIMS.L1, L2 = DIMS.L2;

  // hull and deck
  const H = hullGeo(lod), DK = deckGeo(H.top, lod);
  const hullMeshes = [[H.grey, m.hull], [H.boot, m.boot], [H.red, m.red], [DK.teak, m.teak]].map(([g, mt]) => { const x = new THREE.Mesh(g, mt); x.castShadow = x.receiveShadow = true; root.add(x); return x; });
  add('deckSteel', DK.edge);

  // ── SUPERSTRUCTURE: L1 (deck of the 15 cm turrets, y 9.9), L2 (upper deck, y 12.7) ──
  const oct = (x0, x1, hw, he, tf, ta) => [[x1, -he], [x1, he], [x1 - tf, hw], [x0 + ta, hw], [x0, he], [x0, -he], [x0 + ta, -hw], [x1 - tf, -hw]];
  const l1 = oct(-49, 50, 14.2, 9.0, 5.5, 5.5), l2 = rr(-48, 47, -7.5, 7.5, 2.6, 2.6);
  add('sup', slab(l1, 6.85, L1 - .02)); add('deckSteel', slab(oct(-48.9, 49.9, 14.12, 8.95, 5.5, 5.5), L1 - .05, L1 + .02, .02));
  add('sup', slab(l2, L1 - .1, L2 - .02)); add('deckSteel', slab(rr(-47.92, 46.92, -7.42, 7.42, 2.55, 2.55), L2 - .05, L2 + .02, .02));
  if (D0) { rail2(l1.concat([l1[0]]).filter((p, i) => true).map(([x, z]) => [x * .999, z * .994]), L1); rail2(l2.concat([l2[0]]).map(([x, z]) => [x, z * .99]), L2, { step: 1.5 }); }
  // round portholes in the walls of L1 and L2
  if (D0) for (let x = -41; x <= 42; x += 2.3) { if ([38, 0, -36].some(t => Math.abs(x - t) < 3.6) && false) continue; for (const s of [1, -1]) { ports.push([V(x, 8.55, s * 14.22), V(0, 0, s), .36]); if (Math.abs(x) < 44 && Math.abs(x) > 2) ports.push([V(x + 1.1, 11.4, s * 7.52), V(0, 0, s), .32]); } }

  // ── FORWARD SUPERSTRUCTURE: conning tower, bridges, tower mast, forward rangefinder ──
  add('sup', cyl(3.6, 3.6, L2 - .1, 16.8, 43.5, 0, 32, 1, .89));                                                                  // armoured conning tower
  add('black', cyl(3.63, 3.63, 16.05, 16.35, 43.5, 0, 32, 1, .89).translate(0, 0, 0));
  add('sup', [cyl(2.9, 2.9, 16.8, 17.9, 43.5, 0, 28), SPH(2.4, 24, 10, 0, PI * 2, 0, PI / 2).scale(1, .72, 1).translate(43.5, 17.9, 0)]);
  add('sup', [rod([43.5, 18.6, -5.3], [43.5, 18.6, 5.3], .42, 12), blk(42.9, 44.1, 18.1, 19.1, 4.9, 5.6, .08), blk(42.9, 44.1, 18.1, 19.1, -5.6, -4.9, .08)]);
  const b1 = rr(30, 42, -7, 7, 3.4, .4), b2 = rr(29, 41.5, -8, 8, 3.0, .6), b3 = rr(24.5, 39, -7, 7, 2.6, 1.2), b4 = rr(24.5, 37.4, -7.2, 7.2, 3.0, 1.2), tw = rr(27.5, 36.5, -4.2, 4.2, 4.1, .6, 6), tw2 = rr(28.3, 35.5, -3.5, 3.5, 3.45, .6, 6);
  add('sup', [slab(b1, L2 - .1, 15.5), slab(b2, 15.45, 18.1), slab(b3, 18.05, 20.8), slab(b4, 20.75, 23.36), slab(tw, 23.3, 28.5), slab(tw2, 28.45, 31.0)]);
  add('sup', slab(rr(24.5, 30.5, -5.5, 5.5, .6, .6), L2 - .1, 18.1));                                                                    // rear part of the bridges (stairs, cabins)
  add('deckSteel', [slab(rr(29.05, 41.45, -7.95, 7.95, 2.95, .6), 18.06, 18.13, .01), slab(rr(24.55, 38.95, -6.95, 6.95, 2.55, 1.2), 20.76, 20.83, .01)]);
  if (D0) { rail2(rr(29.05, 41.45, -7.95, 7.95, 2.95, .6).filter(p => p[0] > 38.4).map(p => [p[0], p[1] * .99]), 18.13); rail2(rr(24.55, 38.95, -6.95, 6.95, 2.55, 1.2).filter(p => p[0] > 37.4).map(p => [p[0], p[1] * .99]), 20.83); }
  if (D1) { add('glass', winAlong(b2, 16.55, 17.55, (x, z) => x > 33.5)); add('glass', winAlong(b3, 19.25, 20.15, (x, z) => x > 32)); add('glass', winAlong(b4, 22.0, 22.7, (x, z) => x > 33.5, .9)); add('glass', winAlong(b1, 14.3, 14.85, (x, z) => x > 39, .9)); }
  if (D0) for (let x = 25.6; x < 33; x += 1.6) for (const s of [1, -1]) { ports.push([V(x, 19.5, s * 7.02), V(0, 0, s), .34]); ports.push([V(x + .5, 22.1, s * 7.22), V(0, 0, s), .34]); }
  for (const s of [1, -1]) {                                                                                                   // wings of the navigation bridge
    add('deckSteel', blk(36.8, 41, 15.38, 15.52, 7.6 * s - (s < 0 ? 3.0 : 0), 7.6 * s + (s > 0 ? 3.0 : 0), .02));
    add('sup', blk(36.8, 41, 15.0, 15.4, s > 0 ? 7.8 : -10.6, s > 0 ? 10.6 : -7.8, .04));
    if (D0) rail2([[36.8, 10.55 * s], [41, 10.55 * s], [41, 8.1 * s]], 15.52, { pipe: true, step: 1.4 });
  }
  // platforms of the tower mast: searchlights (23.5), top (28.6)
  add('deckSteel', [slab(rr(24.4, 37.6, -7.5, 7.5, 3.1, 1.2), 23.34, 23.48, .02), slab(rr(27, 37.3, -5.3, 5.3, 4.9, 1.0, 6), 28.45, 28.6, .02), slab(rr(27.6, 36.3, -4.4, 4.4, 4.3, .8, 6), 30.95, 31.05, .02)]);
  if (D0) { rail2(rr(24.4, 37.6, -7.5, 7.5, 3.1, 1.2).map(p => [p[0], p[1] * .985]).concat([[37.6, -.1]]), 23.48); rail2(rr(27, 37.3, -5.3, 5.3, 4.9, 1.0, 6).map(p => [p[0], p[1] * .985]), 28.6); }
  const searchlight = (x, y, z, ry = 0) => { if (!D1) return; add('sup', [cyl(.35, .45, y, y + .5, x, z, 10), new THREE.CylinderGeometry(.75, .75, 1.1, 16).rotateZ(PI / 2).rotateY(ry).translate(x, y + 1.25, z), blk(x - .2, x + .2, y + .4, y + .9, z - .5, z + .5).rotateY(0)]);
    if (D1) add('glass', new THREE.CircleGeometry(.66, 16).rotateY(PI / 2 + ry).translate(x + .56 * Math.cos(ry), y + 1.25, z - .56 * Math.sin(ry))); };
  for (const s of [1, -1]) searchlight(32, 23.5, 6.3 * s);
  // forward top rangefinder (rotating cupola) with the radar mattress on its face
  add('sup', [cyl(3.3, 3.3, 30.95, 32.4, 31.8, 0, 32), cyl(3.05, 3.05, 32.35, 33.95, 31.8, 0, 32), SPH(3.05, 28, 8, 0, PI * 2, 0, PI / 2).scale(1, .38, 1).translate(31.8, 33.95, 0)]);
  add('sup', [rod([31.8, 33.15, -5.9], [31.8, 33.15, 5.9], .52, 14), blk(31.1, 32.5, 32.6, 33.75, 5.4, 6.2, .08), blk(31.1, 32.5, 32.6, 33.75, -6.2, -5.4, .08)]);
  add('sup', [blk(34.75, 35.0, 33.5, 35.6, -2.15, 2.15, .03), blk(34.2, 34.8, 33.8, 34.0, -.5, .5), blk(34.2, 34.8, 35.0, 35.2, -.5, .5)]);
  if (D1) { const bars = []; for (let i = 0; i <= 8; i++) bars.push(blk(34.98, 35.08, 33.55, 35.55, -2.1 + i * .525 - .025, -2.1 + i * .525 + .025, .005)); for (let j = 0; j <= 4; j++) bars.push(blk(34.98, 35.08, 33.55 + j * .5 - .025, 33.55 + j * .5 + .025, -2.1, 2.1, .005)); add('dark', bars); }
  // foremast on top of the tower
  add('sup', [rod([29.4, 33.0, 0], [29.4, 46, 0], .34, 10, .17), rod([29.4, 42.4, -6.2], [29.4, 42.4, 6.2], .12, 6), rod([29.4, 44.6, -3.2], [29.4, 44.6, 3.2], .08, 6), cyl(.9, .9, 39.4, 39.6, 29.4, 0, 12)]);

  // ── DIRECTOR WINGS (y 26), one on each side, a stage for close shots with characters: platform x 8...32, z 8...16 on sheet-steel brackets;
  //    at the front it stands on the director crew room (x 24.5...32), at the rear on a longitudinal girder with a column; a gangway (x 28.6...31.9) leads from the tower to a door ──
  const W = { x0: 8, x1: 32, z0: 8, z1: 16, y: DIMS.wingY };
  const door = (x, y, z, s, w = .9, h = 1.85) => { const o = [blk(x - w / 2 - .09, x + w / 2 + .09, y, y + h + .12, s > 0 ? z : z - .05, s > 0 ? z + .05 : z, .02), blk(x - w / 2, x + w / 2, y + .06, y + h, s > 0 ? z + .04 : z - .09, s > 0 ? z + .09 : z - .04, .03)];
    if (D0) { for (const [dx, dy] of [[-1, .35], [-1, h / 2], [-1, h - .35], [1, .35], [1, h / 2], [1, h - .35]]) o.push(blk(x + dx * (w / 2 - .06) - .025, x + dx * (w / 2 - .06) + .025, y + dy - .11, y + dy + .11, s > 0 ? z + .09 : z - .14, s > 0 ? z + .14 : z - .09, .008));   // dog levers
      o.push(rod([x + w * .28, y + .95, z + .13 * s], [x + w * .28, y + 1.2, z + .13 * s], .022, 5)); }
    return o; };                                                                                                                  // door in a wall facing z: frame, leaf, six dog levers, handle
  for (const s of [1, -1]) {
    const S = s > 0, B = (x0, x1, y0, y1, z0, z1, r = .03) => S ? blk(x0, x1, y0, y1, z0, z1, r) : blk(x0, x1, y0, y1, -z1, -z0, r);
    const fl = cham(W.x0, W.x1, W.z0, W.z1, 1.4).map(([x, z]) => [x, z * s]);
    add('floor', [slab(S ? fl : fl.slice().reverse(), W.y - .22, W.y, .03), B(28.6, 31.9, W.y - .22, W.y, 4.1, 8.2, .02)]);       // riveted plate floor, gangway to the tower
    if (D1) add('sup', [B(W.x0 + .2, W.x1 - 1.4, 24.85, W.y + .06, 15.92, 16.0, .015), B(W.x1 - .02, W.x1 + .06, 24.85, W.y + .06, 8.0, 14.6, .015), B(W.x0 - .06, W.x0 + .02, 24.85, W.y + .06, 8.0, 15.4, .015)]);   // sheet-steel edge skirt
    add('sup', [B(24.5, 32, 20.75, 25.8, 7.0, 9.6, .05), B(8.2, 24.6, 23.15, 25.8, 7.95, 8.7, .03), cyl(.45, .52, L1 - .05, 23.2, 9.0, 8.6 * s, 12), cyl(1.25, 1.4, L1 - .05, 20.8, 28, 8.4 * s, 24)]);   // crew room, girder, column, pedestal
    if (D1) for (const x of [9.0, 12.8, 16.6, 20.4, 24.2, 27.0, 29.8]) { const zi = x > 24.4 ? 9.6 : 8.7, yb = x > 24.4 ? 22.6 : 23.2;   // brackets with flanges
      const g = new THREE.ExtrudeGeometry(new THREE.Shape([[zi, 0], [15.75, 0], [15.75, -.55], [zi, -(25.78 - yb)]].map(([z, y]) => new THREE.Vector2(z, y))), { depth: .14, bevelEnabled: false }).translate(0, 0, -.07).rotateY(-PI / 2).translate(x, 25.78, 0);
      add('sup', [S ? g : mz(g), B(x - .14, x + .14, 25.6, 25.78, zi, 15.75, .01)]); }
    if (D0) {
      for (const x of [25.6, 27.2]) ports.push([V(x, 23.6, 9.62 * s), V(0, 0, s), .36]);                                           // portholes of the crew room
      add('sup', door(30.25, W.y, 4.2 * s, s));                                                                                // door from the gangway into the tower
      for (let k = 0; k < 4; k++) add('sup', rod([32.2 + k * .16, 23.5, 4.27 * s], [32.2 + k * .16, 30.9, 4.27 * s], .04, 5));   // cable bundle down the tower wall
      for (const y of [24.2, 26.9, 29.6]) add('sup', B(32.0, 32.95, y - .05, y + .05, 4.2, 4.42, .01));                            // clamps
      add('sup', [rod([26.2, 23.5, 4.3 * s], [26.2, 30.9, 4.3 * s], .09, 8), rod([26.65, 23.5, 4.28 * s], [26.65, 30.9, 4.28 * s], .06, 6), rod([24.6, 24.4, 9.66 * s], [31.9, 24.4, 9.66 * s], .05, 6)]);   // pipes
      add('sup', [B(33.0, 33.75, 26.7, 27.55, 4.2, 4.45, .03), B(27.3, 27.9, 27.3, 27.8, 4.2, 4.38, .03), B(13.0, 14.4, W.y, W.y + 1.0, 8.22, 8.85, .04), B(19.5, 20.4, W.y, W.y + .55, 8.22, 8.7, .03)]);   // lockers
      add('sup', rod([28.6, 25.3, 7.9 * s], [31.9, 25.3, 7.9 * s], .07, 6));                                                 // cable tray under the gangway
      for (let y = L1 + .3; y < W.y + 1.0; y += .3) add('sup', new THREE.CylinderGeometry(.022, .022, .55, 5).rotateZ(PI / 2).translate(10.22, y, 8.95 * s));   // ladder from L1 up to the wing
      for (const x of [9.95, 10.5]) add('sup', cyl(.03, .03, L1, W.y + 1.0, x, 8.95 * s, 6));
      add('floor', B(9.8, 10.65, W.y - .02, W.y + .03, 8.2, 9.4, .01));                                                         // hatch above the ladder
      const ry = S ? -PI / 4 : PI / 4, lx = 30.7, lz = 14.5 * s;                                                                 // signal lamp on the front corner
      add('sup', [cyl(.15, .2, W.y, W.y + .9, lx, lz, 10), new THREE.CylinderGeometry(.32, .32, .55, 14).rotateZ(PI / 2).rotateY(ry).translate(lx, W.y + 1.15, lz), blk(lx - .06, lx + .06, W.y + .85, W.y + 1.2, lz - .35, lz + .35, .01)]);
      add('glass', new THREE.CircleGeometry(.27, 14).rotateY(PI / 2 + ry).translate(lx + .28 * Math.cos(ry), W.y + 1.15, lz - .28 * Math.sin(ry)));
    }
    if (D0) { const o = W.z1 - .15, c = 1.4; railPath([[W.x1 - .15, W.y, (W.z0 + .15) * s], [W.x1 - .15, W.y, (o - c) * s], [W.x1 - c, W.y, o * s], [W.x0 + .15, W.y, o * s], [W.x0 + .15, W.y, (W.z0 + .15) * s], [28.65, W.y, (W.z0 + .15) * s]], { step: 1.6, pipe: true });
      railPath([[28.65, W.y, (W.z0 + .15) * s], [28.65, W.y, 4.3 * s]], { step: 1.6, pipe: true }); railPath([[31.85, W.y, (W.z0 + .15) * s], [31.85, W.y, 4.3 * s]], { step: 1.6, pipe: true }); }
    if (S) { add('sup', cyl(1.3, 1.3, W.y, W.y + .08, 28, 11, 32)); if (starboardDirector) add('sup', sl8(28, W.y + .08, 11));   // starboardDirector false: an empty bolted ring for a film's own hero device
      else if (D0) for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; add('dark', cyl(.05, .05, W.y + .08, W.y + .14, 28 + 1.12 * Math.cos(a), 11 + 1.12 * Math.sin(a), 6)); } }
    else add('sup', [cyl(1.3, 1.3, W.y, W.y + .08, 28, -11, 32), ...sl8(28, W.y + .08, -11)]);
  }

  // ── SUPERSTRUCTURE BETWEEN THE TOWER AND THE FUNNEL (two levels; from the side there must be no "gate" or opening) ──
  add('sup', [slab(rr(11.6, 25.2, -4.6, 4.6, .8, 2.0), L2 - .1, 18.1), slab(rr(11.75, 25.0, -4.2, 4.2, .6, 1.6), 18.05, 20.8), slab(rr(11.9, 25.0, -3.4, 3.4, .6, 1.2), 20.75, 23.3)]);
  if (D1) add('deckSteel', [slab(rr(11.7, 25.1, -4.5, 4.5, .75, 1.95), 18.06, 18.13, .01), slab(rr(11.85, 24.9, -4.1, 4.1, .55, 1.55), 20.76, 20.83, .01), slab(rr(12.0, 24.9, -3.3, 3.3, .55, 1.15), 23.26, 23.33, .01)]);
  if (D0) { for (let x = 13; x < 24.6; x += 1.6) for (const s of [1, -1]) { ports.push([V(x, 15.6, s * 4.62), V(0, 0, s), .34]); ports.push([V(x + .6, 19.6, s * 4.22), V(0, 0, s), .34]); }
    for (const s of [1, -1]) { add('sup', door(18.9, L2, 4.6 * s, s)); add('sup', door(22.3, 18.13, 4.2 * s, s)); }
    rail2(rr(12.0, 24.9, -3.3, 3.3, .55, 1.15).map(p => [p[0], p[1] * .98]), 23.33, { step: 1.4 }); }

  // ── FUNNEL (single, with a cap) and its searchlight platform ──
  const FX = 6;
  const FT = 24.0;                                                                                                              // top of the funnel casing
  add('sup', [cyl(5.5, 5.5, L2 - .1, FT, FX, 0, 40, 1, .655), cyl(5.66, 5.66, FT - .3, FT + .35, FX, 0, 40, 1, .66)]);
  add('black', [cyl(5.2, 5.2, FT + .3, FT + 1.02, FX, 0, 36, 1, .64), cyl(5.3, 5.3, FT + .35, FT + .37, FX, 0, 36, 1, .64)]);
  add('sup', [slab(oval(FX - .2, 0, 5.45, 3.52, 36), FT + 1.0, FT + 1.35, .06)]);
  for (const [x, z] of [[FX + 4.3, 0], [FX - 4.3, 0], [FX, 3.0], [FX, -3.0]]) add('sup', cyl(.08, .08, FT + .3, FT + 1.02, x, z, 6));
  add('deckSteel', slab(oval(FX, 0, 7.5, 5.9, 36), 18.45, 18.6, .02)); if (D0) rail2(oval(FX, 0, 7.42, 5.82, 36).concat([[FX + 7.42, 0]]), 18.6);
  for (const s of [1, -1]) for (const x of [FX - 2.6, FX + 2.6]) searchlight(x, 18.6, 4.75 * s, s > 0 ? -PI / 2 : PI / 2);
  for (const z of [-1.1, 1.1]) add('sup', rod([FX - 5.35, L2, z], [FX - 5.25, FT + .7, z], .2, 8));                                           // steam pipes at the rear
  if (D0) for (let y = L2 + .5; y < FT - .4; y += .34) add('sup', new THREE.CylinderGeometry(.022, .022, .5, 5).rotateX(PI / 2).translate(FX - 5.6, y, -2.0));

  // ── MIDSHIPS: athwartships catapult, hangar, mainmast, cranes, boats ──
  add('sup', [cyl(1.2, 1.4, L2 - .05, 13.6, -7.5, 0, 20), blk(-8.0, -7.0, 13.6, 13.85, -16, 16, .04), blk(-8.0, -7.0, 14.45, 14.7, -16, 16, .04)]);
  if (D1) for (let z = -15.5; z < 15.6; z += 1.0) { add('sup', rod([-7.9, 13.8, z], [-7.9, 14.5, z + .5], .045, 4)); add('sup', rod([-7.1, 13.8, z], [-7.1, 14.5, z + .5], .045, 4)); }
  if (D0) add('dark', [blk(-7.85, -7.7, 14.7, 14.8, -16, 16, .01), blk(-7.3, -7.15, 14.7, 14.8, -16, 16, .01)]);
  const hg = rr(-27, -12, -6, 6, .8, .8);
  add('sup', slab(hg, L2 - .1, 17.6, .12)); add('deckSteel', slab(rr(-26.9, -12.1, -5.9, 5.9, .75, .75), 17.56, 17.63, .01));
  if (D1) for (let z = -5; z <= 5.01; z += .62) add('sup', blk(-11.98, -11.85, L2 + .1, 16.9, z - .05, z + .05, .01));                                // hangar doors
  add('sup', [rod([-20, 17.5, 0], [-20, 41.5, 0], .5, 12, .26), rod([-20, 35, -7], [-20, 35, 7], .14, 6), rod([-20, 39, -3.6], [-20, 39, 3.6], .09, 6), cyl(1.6, 1.6, 29.85, 30.0, -20, 0, 16)]);
  if (D0) { rail2(oval(-20, 0, 1.55, 1.55, 14).concat([[-18.45, 0]]), 30.0, { h: .9, step: .9 }); for (const s of [1, -1]) { P.wire.push(faceUV(rod([-20, 40, 0], [-14.2, L2 + .1, 7.0 * s], .035, 4)), faceUV(rod([-20, 40, 0], [-40, L2 + .1, 6.5 * s], .035, 4)), faceUV(rod([-20, 35, 6.9 * s], [-20, 40.5, 0], .02, 4))); }
    P.wire.push(faceUV(rod([29.4, 45, 0], [-20, 41, 0], .03, 4)), faceUV(rod([29.4, 42.4, 6.1], [29.4, 31, 4], .02, 4)), faceUV(rod([29.4, 42.4, -6.1], [29.4, 31, -4], .02, 4))); }
  for (const s of [1, -1]) {                                                                                                   // cranes
    add('sup', [cyl(.75, .8, L1 - .05, 15.2, -11, 8.8 * s, 16), blk(-12.2, -9.8, 15.2, 16.9, 7.9 * s - .9 * (s < 0 ? 1 : 0), 8.8 * s + .9, .1)]);
    const A = V(-10.4, 16.3, 8.8 * s), B = V(3.6, 24.4, 9.7 * s), d = B.clone().sub(A), len = d.length(), u = d.clone().normalize(), side = V(0, 0, 1), upv = u.clone().cross(side).normalize().negate();
    const cor = (t, a, b) => { const w = lerp(.55, .15, t); return A.clone().addScaledVector(u, len * t).addScaledVector(side, a * w).addScaledVector(upv, b * w); };
    const corners = [[1, 1], [1, -1], [-1, -1], [-1, 1]];
    for (const [a, b] of corners) add('sup', rod(cor(0, a, b).toArray(), cor(1, a, b).toArray(), .07, 5));
    if (D1) { const n = Math.round(len / 1.6); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const c0 = corners[k], c1 = corners[(k + 1) % 4]; add('sup', rod(cor(i / n, ...c0).toArray(), cor((i + 1) / n, ...c1).toArray(), .035, 4)); } }
    if (D1) add('sup', cyl(.3, .3, B.y - .3, B.y + .3, B.x, B.z, 10)); if (D0) P.wire.push(faceUV(rod(B.toArray(), [B.x, 19.4, B.z], .025, 4)));
    if (D0) add('dark', blk(B.x - .25, B.x + .25, 18.8, 19.4, B.z - .2, B.z + .2, .05));
    if (D1) for (const [x0, len_, bm] of [[18.5, 10.5, 2.9], [2.1, 7.2, 2.4]]) { const b = boat(x0, L2 + .25, 6.25 * s, len_, bm); add('sup', b.S); add('canvas', b.C); add('sup', b.D); }
  }

  // ── AFT SUPERSTRUCTURE: aft control position with its rangefinder, mainmast stub, aft directors ──
  const at = rr(-43, -34, -3.8, 3.8, .5, 3.2);
  add('sup', slab(at, L2 - .1, 18.8)); if (D1) add('glass', winAlong(at, 17.55, 18.3, (x, z) => x < -38 || Math.abs(z) > 3.5));
  add('sup', [cyl(2.5, 2.5, 18.75, 19.4, -38.5, 0, 24), SPH(2.35, 24, 10, 0, PI * 2, 0, PI / 2).scale(1, .72, 1).translate(-38.5, 19.4, 0), rod([-38.5, 19.9, -5.5], [-38.5, 19.9, 5.5], .42, 12)]);
  add('sup', [rod([-42.3, 18.7, 0], [-42.3, 28, 0], .24, 8, .13), rod([-42.3, 25.6, -3.2], [-42.3, 25.6, 3.2], .08, 6)]);
  for (const s of [1, -1]) add('sup', [cyl(.9, 1.1, L2 - .05, 16.0, -30.5, 5.0 * s, 16), ...sl8(-30.5, 16.0, 5.0 * s)]);

  // ── SECONDARY GUNS: 6 x 15 cm (L1), 8 x 10.5 cm (raised platforms), 6 x 3.7 cm ──
  const T15 = turretGeo(lod, { x: .56, y: .7, z: .55 }, false), flak = [], flakA = [];
  for (const s of [1, -1]) for (const [x, aft] of [[38, 0], [0, 0], [-36, 1]]) {
    const z = 11.6 * s, y = L1 + 1.0, mtx = new THREE.Matrix4().makeRotationY(aft ? PI : 0).setPosition(x, y, z);
    add('sup', cyl(2.65, 2.75, L1 - .1, y + .02, x, z, 24));
    add('sup', T15.body.clone().applyMatrix4(mtx)); if (T15.black) add('black', T15.black.clone().applyMatrix4(mtx));
    const g = new THREE.Matrix4().multiplyMatrices(mtx, new THREE.Matrix4().makeTranslation(T15.tr.x, T15.tr.y, 0));
    add('gun', T15.bar.clone().applyMatrix4(g)); if (T15.bags) add('canvas', T15.bags.clone().applyMatrix4(g)); if (T15.bore) add('black', T15.bore.clone().applyMatrix4(g));
  }
  const A105 = aa105(lod);
  for (const s of [1, -1]) for (const x of [22.5, 13.5, -16, -26]) {
    const z = 11.8 * s, y0 = L1 + 1.3; flak.push(V(x + 7.55, y0 + 1.85, z)); if (!D1) continue;
    add('sup', [cyl(2.6, 2.6, L1 - .05, y0, x, z, 28)]); add('deckSteel', cyl(2.5, 2.5, y0, y0 + .03, x, z, 28));
    if (D1) add('sup', G.lathe([[2.48, 0], [2.6, 0], [2.6, .95], [2.48, .95]], 28).translate(x, y0, z));
    const mtx = new THREE.Matrix4().makeTranslation(x, y0, z);
    add('sup', A105.S.map(g => g.clone().applyMatrix4(mtx))); add('black', A105.K.map(g => g.clone().applyMatrix4(mtx))); add('gun', A105.Gn.map(g => g.clone().applyMatrix4(mtx)));
  }
  const F37 = flak37(lod);
  for (const s of [1, -1]) for (const [x, z] of [[44.5, 8.8], [-45, 8.0], [-31.5, 9.0]]) {
    const mtx = new THREE.Matrix4().makeTranslation(x, L1, z * s); if (D1) add('sup', F37.map(g => g.clone().applyMatrix4(mtx)));
    if (D0) add('sup', G.lathe([[1.15, 0], [1.22, 0], [1.22, .85], [1.15, .85]], 18).translate(x, L1, z * s));
    flakA.push(V(x + 3.0, L1 + 1.2, z * s));
  }

  // ── DECK FITTINGS: breakwater, anchors, chains, capstans, bollards, vents, jack staff and ensign staff (bare, no flags) ──
  { const y = x => deckY(x, 9) - .1;
    add('sup', [rod([95.2, y(95) + .6, 0], [88.4, y(88.4) + .6, 11.2], .06, 4), rod([95.2, y(95) + .6, 0], [88.4, y(88.4) + .6, -11.2], .06, 4)]);
    const bw = s => { const a = [95.2, 0], b = [88.4, 11.2 * s], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), g = blk(-l / 2, l / 2, 0, 1.25, -.05, .05, .02); g.rotateY(Math.atan2(-dz, dx)).translate((a[0] + b[0]) / 2, y(91.8), (a[1] + b[1]) / 2); return g; };
    add('sup', [bw(1), bw(-1)]);
    if (D1) for (let i = 1; i < 7; i++) for (const s of [1, -1]) { const t = i / 7, x = lerp(95.2, 88.4, t), z = 11.2 * t * s; add('sup', blk(x - .9, x - .05, y(x), y(x) + 1.15 * (1 - .35 * 0), z - .03, z + .03, .01)); }
  }
  const capstan = (x, z, r = .55) => { const y = deckY(x, z); add('dark', [cyl(r * 1.25, r * 1.25, y - .1, y + .12, x, z, 18), cyl(r, r * .85, y + .1, y + .75, x, z, 18), cyl(r * 1.1, r * 1.1, y + .75, y + .9, x, z, 18)]); };
  if (D1) { capstan(104.5, 2.6, .62); capstan(104.5, -2.6, .62); } if (D0) { capstan(96.5, 5.2, .4); capstan(96.5, -5.2, .4); capstan(-112, 3.6, .45); capstan(-112, -3.6, .45); }
  if (D1) { const chain = (pts) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.round(l / .36), ang = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
      for (let k = 0; k < n; k++) { const t = (k + .5) / n, x = lerp(a[0], b[0], t), z = lerp(a[2], b[2], t); add('dark', new THREE.TorusGeometry(.13, .045, 4, 8).scale(1.5, 1, 1).rotateX(k % 2 ? PI / 2 : 0).rotateY(ang).translate(x, deckY(x, z) + .08, z)); } } };
    for (const s of [1, -1]) { chain([[113.2, 0, 3.9 * s], [104.5, 0, 2.6 * s], [101.5, 0, 2.2 * s]]); add('dark', [cyl(.5, .5, deckY(113.2, 3.9 * s) - .1, deckY(113.2, 3.9 * s) + .12, 113.2, 3.9 * s, 14), cyl(.4, .4, deckY(101.5, 2.2) - .1, deckY(101.5, 2.2) + .1, 101.5, 2.2 * s, 12)]); }
    chain([[110.2, 0, 4.6], [104.5, 0, 3.1]]); add('dark', cyl(.5, .5, deckY(110.2, 4.6) - .1, deckY(110.2, 4.6) + .12, 110.2, 4.6, 14));
    add('deckSteel', [blk(100.8, 114, deckY(108, 3) - .02, deckY(108, 3) + .03, 1.6, 4.9, .01), blk(100.8, 114, deckY(108, 3) - .02, deckY(108, 3) + .03, -4.9, -1.6, .01)]); }
  const bollard = (x, s) => { const z = (hbDeck(x) - .95) * s, y = deckY(x, z); add('sup', [blk(x - .9, x + .9, y - .1, y + .1, z - .35, z + .35, .03), cyl(.24, .24, y, y + .75, x - .45, z, 12), cyl(.24, .24, y, y + .75, x + .45, z, 12), cyl(.32, .32, y + .72, y + .8, x - .45, z, 12), cyl(.32, .32, y + .72, y + .8, x + .45, z, 12)]); };
  if (D0) for (const x of [118, 100, 71, 50, -62, -90, -108, -119]) { bollard(x, 1); bollard(x, -1); }
  const vent = (x, z) => { const y = deckY(x, z); add('sup', [cyl(.28, .28, y - .1, y + .9, x, z, 12), SPH(.55, 14, 6, 0, PI * 2, 0, PI / 2).scale(1, .55, 1).translate(x, y + .9, z)]); };
  if (D0) for (const [x, z] of [[99, 7.4], [99, -7.4], [70, 11], [70, -11], [-96, 8.5], [-96, -8.5], [-66, 12], [-66, -12]]) vent(x, z);
  add('sup', [rod([125.0, sheer(125) - .2, 0], [124.7, 17.6, 0], .1, 8, .06), rod([-124.9, sheer(-124.9) - .2, 0], [-124.5, 13.6, 0], .1, 8, .06)]);   // jack staff and ensign staff, bare (no flags)
  // anchors in the hawse pipes: two to starboard, one to port
  const AG = anchorGeo();
  if (D1) for (const [x, s] of [[114.3, 1], [110.2, 1], [114.3, -1]]) { const y = sheer(x) - 2.1, h = hullPt(x, y, s), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), h.n);
    const g = AG.clone().applyQuaternion(q).translate(...h.p.clone().addScaledVector(h.n, .32).toArray()); add('dark', g);
    add('sup', new THREE.TorusGeometry(.72, .12, 6, 16).applyQuaternion(q).translate(...h.p.clone().addScaledVector(h.n, .04).add(V(0, .75, 0)).toArray()));
    add('black', new THREE.CircleGeometry(.62, 16).applyQuaternion(q).translate(...h.p.clone().addScaledVector(h.n, .03).add(V(0, .75, 0)).toArray())); }
  // degaussing cable along the hull side (1.25 m below the deck edge)
  if (D1) for (const s of [1, -1]) { const pts = []; for (let x = -124.2; x <= 124.6; x += 2) { const y = sheer(x) - 1.25, z = halfB(x, y); pts.push(V(x, y, (z + .07) * s)); }
    P.dark.push(faceUV(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, .07, 5))); }
  // railing along the deck edge
  if (D0) for (const s of [1, -1]) { const pts = []; for (let i = 0; i < H.top.length; i += 2) { const [x, y, hb] = H.top[i]; if (hb < 1.2) continue; pts.push([x, y + .02, (hb - .18) * s]); } railPath(pts, { step: 1.6 }); }
  // portholes in the hull (two rows forward, one aft; the armour belt amidships has none)
  if (D0) { const R = M.rng(seed * 31 + 7);
    const pt = (x, dy, s) => { const h = hullPt(x, sheer(x) - dy, s); ports.push([h.p, h.n, .4]); if (R() < .75) strk.push([h.p.clone().add(V(0, -.24, 0)), h.n, .3 + R() * .15, .9 + R() * 1.6]); };
    for (const s of [1, -1]) { for (let x = 57; x < 117; x += 2.9 + R() * .9) { if (Math.abs(x - 114.3) < 1.6 || Math.abs(x - 110.2) < 1.6) continue; pt(x, 2.15, s); }
      for (let x = 62; x < 111; x += 3.4 + R() * .8) pt(x, 4.1, s);
      for (let x = -121; x < -49; x += 3.0 + R() * .9) pt(x, 2.1, s);
      for (let x = -116; x < -84; x += 3.6 + R() * .8) pt(x, 4.0, s);
      for (let x = -112; x < 106; x += 9 + R() * 5) { const h = hullPt(x, sheer(x) - .3, s); strk.push([h.p, h.n, .4 + R() * .3, 1.8 + R() * 2.2]); }                // scupper stains below the deck edge
      for (const x of [114.3, 110.2]) if (s > 0 || x > 112) { const h = hullPt(x, sheer(x) - 1.3, s); strk.push([h.p, h.n, 1.1, 3.6]); } } }

  const strut = (a, b, w, t) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), yA = d.clone().normalize(), zA = V(1, 0, 0).addScaledVector(yA, -yA.x).normalize(), xA = yA.clone().cross(zA), c = A.clone().add(B).multiplyScalar(.5);   // streamlined strut (wide along the flow)
    return (LODG ? new THREE.BoxGeometry(t, d.length(), w) : G.rbox(t, d.length(), w, t * .45, 2)).applyMatrix4(new THREE.Matrix4().makeBasis(xA, yA, zA)).translate(c.x, c.y, c.z); };
  // ── UNDERWATER: skeg, shafts with brackets, three three-bladed propellers, two rudders ──
  if (D1) { const sk = new THREE.Shape([[-60, -9.0], [-60, -9.6], [-80, -9.42], [-92, -8.35], [-100.6, -7.35], [-101.7, -6.6], [-101.4, -5.6], [-98, -4.4], [-85, -6.8], [-70, -8.6]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(sk, { depth: .9, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 2, curveSegments: 2 }).translate(0, 0, -.45); add('red', g); }
  const PROP = [{ x: -104, y: -6.6, z: 0 }, { x: -95, y: -6.6, z: 8.2 }, { x: -95, y: -6.6, z: -8.2 }];
  if (D1) for (let i = 1; i < 3; i++) { const p = PROP[i], s = Math.sign(p.z), ex = V(-60, -7.6, 6.2 * s), tip = V(p.x + 1.0, p.y, p.z);
    add('red', [rod(ex.toArray(), tip.toArray(), .33, 12), rod([-60, -7.6, 6.2 * s], [-74, -7.3, 6.9 * s], .95, 14, .4)]);
    for (const [y, z] of [[-3.2, 5.0], [-6.0, 3.2]]) { const zz = Math.min(halfB(-91.5, y) - .3, z); add('red', strut([-92, p.y, p.z], [-91.2, y, zz * s], .8, .3)); }
    add('red', cyl(.48, .48, 0, 2.2, 0, 0, 12).rotateZ(PI / 2).translate(-91.8, p.y, p.z)); }
  if (D1) add('red', rod([-101.4, -6.6, 0], [-103.2, -6.6, 0], .42, 14));
  const propGeo = () => { const nb = 3, R0 = .58, R1 = 2.35, nr = [10, 5, 2][lod], nc = [8, 4, 2][lod], parts = [];
    parts.push(G.lathe([[0, -1.2], [.5, -1.2], [.62, -.7], [.62, .5], [.45, 1.1], [0, 1.45]], lod ? 10 : 20).rotateZ(PI / 2));
    for (let b = 0; b < nb; b++) { const pos = [], idx = [], ab = b / nb * PI * 2;
      for (let side = 0; side < 2; side++) for (let i = 0; i <= nr; i++) for (let j = 0; j <= nc; j++) { const t = i / nr, s = j / nc - .5, r = lerp(R0, R1, t);
        const ch = 2.25 * Math.pow(Math.sin(PI * (.2 + .8 * t)), .55) * (1 - .55 * t ** 3) + .12, phi = Math.atan(4.4 / (2 * PI * r)), skew = .38 * t * t;
        const th = .16 * (1 - .8 * t) * Math.sqrt(Math.max(0, 1 - (2 * s) ** 2)) * (side ? -.5 : .5), tg = s * ch * Math.cos(phi) - th * Math.sin(phi), ax = s * ch * Math.sin(phi) + th * Math.cos(phi), a = ab + skew + tg / r;
        pos.push(ax, r * Math.cos(a), r * Math.sin(a)); }
      const o = (nr + 1) * (nc + 1); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const a = i * (nc + 1) + j, b2 = a + nc + 1; idx.push(a, b2, b2 + 1, a, b2 + 1, a + 1, o + a, o + b2 + 1, o + b2, o + a, o + a + 1, o + b2 + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); parts.push(g); }
    return MG(parts.map(g => faceUV(g))); };
  const PG = propGeo(), props = PROP.map((p, i) => { const mm = new THREE.Mesh(PG, m.brass); mm.visible = D1; mm.position.set(p.x, p.y, p.z); mm.castShadow = true; mm.userData.dir = i === 2 ? -1 : 1; root.add(mm); return mm; });
  // rudders: NACA 0016 section, stock at x = -112, z = +/-3.9; balance part 1 m ahead of the stock, blade ~4 m behind it, shoe at the bottom; the port one has its lower half separate (bent by `jam`)
  const RH = 6.3, foil = (t0, t1) => { const ns = [8, 5, 2][lod], nc = [12, 7, 3][lod], ring = nc * 2 - 2, pos = [], idx = [];
    const sec = t => { const tr = t > .78 ? 1 - .3 * ((t - .78) / .22) ** 2 : 1; return { y: -RH * t, c: lerp(4.9, 4.2, t) * tr, le: lerp(1.05, .95, t) }; };
    for (let i = 0; i <= ns; i++) { const { y, c, le } = sec(lerp(t0, t1, i / ns));
      for (let k = 0; k < ring; k++) { const up = k < nc, j = up ? k : ring - k, q = (1 - Math.cos(PI * j / (nc - 1))) / 2, th = .8 * c * (.2969 * Math.sqrt(q) - .126 * q - .3516 * q * q + .2843 * q ** 3 - .1036 * q ** 4) + .02; pos.push(le - q * c, y, up ? th : -th); } }
    for (let i = 0; i < ns; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; idx.push(a, b, b + ring, a, b + ring, a + ring); }
    for (const [i, f] of [[0, 1], [ns, -1]]) { const c0 = pos.length / 3; let cx = 0, cy = 0; for (let k = 0; k < ring; k++) { cx += pos[(i * ring + k) * 3]; cy = pos[(i * ring + k) * 3 + 1]; } pos.push(cx / ring, cy, 0);
      for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; if (f > 0) idx.push(c0, b, a); else idx.push(c0, a, b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return faceUV(g); };
  const RX = -112, RZ = 3.9, rudders = [], rudLower = [];
  for (const s of [-1, 1]) { const top = bottomAt(RX, RZ * s) - .15, g = new THREE.Group(); g.position.set(RX, top, RZ * s); root.add(g);
    const fixed = [cyl(.36, .36, -.1, 2.4, 0, 0, 12), cyl(.56, .56, -.06, .3, 0, 0, 14)]; if (s > 0) fixed.push(foil(0, 1), slab(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2; return [-1.35 + 2.55 * Math.cos(a), .42 * Math.sin(a)]; }), -RH - .12, -RH + .02, .03));
    else fixed.push(foil(0, .5));
    const up = new THREE.Mesh(MG(fixed.map(faceUV)), m.red); g.add(up);
    const lo = new THREE.Group(); lo.position.y = -RH * .5; g.add(lo);
    const lm = new THREE.Mesh(MG([foil(.5, 1).translate(0, RH * .5, 0), faceUV(slab(Array.from({ length: 12 }, (_, i) => { const a = i / 12 * PI * 2; return [-1.35 + 2.55 * Math.cos(a), .42 * Math.sin(a)]; }), -RH * .5 - .12, -RH * .5 + .02, .03))]), m.red); lm.visible = s < 0; lo.add(lm);
    for (const x of [up, lm]) { x.castShadow = x.receiveShadow = true; if (!D1) x.visible = false; }
    rudders.push(g); rudLower.push(lo); }

  // ── MAIN TURRETS 38 cm: Anton, Bruno (superfiring), Caesar (superfiring), Dora ──
  const T38 = turretGeo(lod), turrets = [];
  DIMS.turretX.forEach((x, i) => {
    const y = DIMS.turretY[i], aft = i > 1, yaw = new THREE.Group(); yaw.position.set(x, y, 0); yaw.rotation.y = aft ? PI : 0; root.add(yaw);
    add('sup', [cyl(4.7, 4.75, deckY(x) - .35, y + .02, x, 0, 40), ...(D1 ? [cyl(4.86, 4.86, y - .18, y - .02, x, 0, 40)] : [])]);    // barbette
    const mk = (g, mt) => { if (!g) return null; const x = new THREE.Mesh(g, mt); x.castShadow = x.receiveShadow = true; return x; };
    const body = mk(T38.body, m.sup); yaw.add(body); const bl = mk(T38.black, m.black); if (bl) yaw.add(bl);
    const cradle = new THREE.Group(); cradle.position.copy(T38.tr); yaw.add(cradle); const bg = mk(T38.bags, m.canvas); if (bg) cradle.add(bg);
    const slide = new THREE.Group(); cradle.add(slide); slide.add(mk(T38.bar, m.gun)); const bo = mk(T38.bore, m.black); if (bo) slide.add(bo);
    turrets.push({ yaw, cradle, slide, aft, x, y });
  });

  // ── merge by material ──
  for (const k in P) { if (!P[k].length) continue; const g = MG(P[k]); const x = new THREE.Mesh(g, m[k]); x.castShadow = k !== 'wire' && k !== 'glass'; x.receiveShadow = true; x.name = 'bis_' + k; root.add(x); }
  if (stan.length) { const sg = new THREE.CylinderGeometry(.026, .026, 1.05, 5).translate(0, .525, 0), im = new THREE.InstancedMesh(sg, m.wire, stan.length), mx = new THREE.Matrix4();
    stan.forEach((p, i) => im.setMatrixAt(i, mx.makeTranslation(p.x, p.y, p.z))); im.castShadow = false; im.receiveShadow = true; root.add(im); }
  if (ports.length) { const rim = new THREE.TorusGeometry(.5, .085, 5, 14), gl = new THREE.CircleGeometry(.47, 14).translate(0, 0, -.02); const col = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set(c, i); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
    const pg = MG([col(rim, [.36, .39, .42]), col(gl, [.012, .015, .02])]), im = new THREE.InstancedMesh(pg, m.port, ports.length), q = new THREE.Quaternion(), mx = new THREE.Matrix4();
    ports.forEach(([p, n, d], i) => { q.setFromUnitVectors(V(0, 0, 1), n); im.setMatrixAt(i, mx.compose(p.clone().addScaledVector(n, .05), q, V(d, d, d))); }); im.castShadow = false; root.add(im); }

  if (strk.length && D0) { const w = 64, h = 256, d = new Uint8Array(w * h * 4), R = M.rng(seed * 11 + 5), lines = Array.from({ length: 7 }, () => [R() * .7 + .15, .025 + R() * .05, .35 + R() * .65, .45 + R() * .55]);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, vv = 1 - y / h; let a = 0; for (const [cx, wd, len, k] of lines) { const f = clamp(1 - vv / len); a = Math.max(a, Math.exp(-(((u - cx) / wd) ** 2)) * k * f * f); }
      a *= (.75 + .5 * M.vnoise(u * 9, y / h * 34)) * sst(0, .04, vv) * sst(0, .12, Math.min(u, 1 - u)); const i = (y * w + x) * 4; d[i] = 62; d[i + 1] = 52; d[i + 2] = 44; d[i + 3] = Math.min(255, a * 150); }
    const tx = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); tx.colorSpace = THREE.SRGBColorSpace; tx.magFilter = THREE.LinearFilter; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.generateMipmaps = true; tx.needsUpdate = true;
    const sm = ctx.keepAlpha(new THREE.MeshStandardMaterial({ map: tx, roughness: .85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })), im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).translate(0, -.5, 0), sm, strk.length);
    const mx = new THREE.Matrix4(), xA = V(0, 0, 0), yA = V(0, 0, 0), UP = V(0, 1, 0);
    strk.forEach(([p, n, sw, sh], i) => { xA.crossVectors(UP, n).normalize(); yA.crossVectors(n, xA); mx.makeBasis(xA.clone().multiplyScalar(sw), yA.clone().multiplyScalar(sh), n); mx.setPosition(p.clone().addScaledVector(n, .035)); im.setMatrixAt(i, mx); });
    im.castShadow = false; im.receiveShadow = true; im.renderOrder = 2; root.add(im); }

  // ── ANCHORS (attachment points) and set() ──
  const AN = [], anc = (obj, p) => { const out = p.clone(); AN.push({ obj, p: p.clone(), out }); return out; };
  const anchors = {
    turrets: turrets.map(t => ({ pivot: anc(root, V(t.x, t.y, 0)), muzzles: T38.muzzles.map(mm => anc(t.slide, mm)) })),
    funnel: anc(root, V(FX - .2, FT + 1.4, 0)), bow: anc(root, V(125.5, 12.4, 0)), bowWL: anc(root, V(stemX(0), 0, 0)), stern: anc(root, V(sternX(0), 0, 0)),
    rudders: rudders.map(g => anc(g, V(-1.4, -RH / 2, 0))), props: PROP.map(p => anc(root, V(p.x, p.y, p.z))),
    flak: [...flak, ...flakA].map(p => anc(root, p)), aa: null, wing: { ...W }, domeBase: anc(root, V(28, W.y + .08, 11)), rail: W.y + 1.05,
    crewRail: anc(root, V(12, W.y, 15.3)), crewDirector: anc(root, V(27.6, W.y, 15)),
  };
  anchors.aa = anchors.flak[0];
  const st = { t: 0, turret: [0, 0, 0, 0], elev: [0, 0, 0, 0], recoil: [0, 0, 0, 0], heel: 0, trim: 0, rudder: 0, jam: 0, props: 0, wet: 0 }, inv = new THREE.Matrix4();
  const wetM = [m.hull, m.sup, m.deckSteel, m.floor, m.gun, m.teak, m.boot, m.canvas];
  function set(o = {}) {
    for (const k in o) if (k in st) st[k] = Array.isArray(o[k]) ? o[k].slice() : o[k];
    turrets.forEach((t, i) => { const a = st.turret[i] || 0; t.yaw.rotation.y = t.aft ? PI + a : -a; t.cradle.rotation.z = st.elev[i] || 0; t.slide.position.x = -1.3 * clamp(st.recoil[i] || 0); });
    root.rotation.set(st.heel || 0, 0, st.trim || 0);
    const jam = clamp(st.jam || 0); rudders[1].rotation.y = st.rudder || 0; rudders[0].rotation.y = lerp(st.rudder || 0, -.21, jam);
    rudLower[0].rotation.set(jam * .16, -jam * .3, jam * .12); rudLower[1].rotation.set(0, 0, 0);
    props.forEach(p => { p.rotation.x = (st.props || 0) * p.userData.dir; });
    const w = clamp(st.wet || 0); for (const mt of wetM) { mt.roughness = mt.userData.r0 * (1 - .6 * w); mt.color.copy(mt.userData.c0).multiplyScalar(1 - .16 * w); if (mt.isMeshPhysicalMaterial) mt.clearcoatRoughness = .42 - .34 * w; }
    group.updateWorldMatrix(true, true); inv.copy(group.matrixWorld).invert();
    for (const a of AN) a.out.copy(a.p).applyMatrix4(a.obj.matrixWorld).applyMatrix4(inv);
    return api;
  }
  const api = { group, root, set, anchors, turrets, props, rudders, DIMS, halfB, deckY, lod };
  set({});
  return api;
}
// ── DEMO ──────────────────────────────────────────────────────────────────────────────────────────────────────────────
export async function demo(ctx) {
  const { showcase } = await import('../world/showcase.js'), SEA = await import('../sets/sea.js');
  const api = await build(ctx, { lod: +(ctx.Q.get('lod') || 0) });
  const W = await SEA.world(ctx, 'sea_grey', { sky: false, center: [0, 0], half: 150, sunDist: 600, near: .3 }), sea = W.sea;
  ctx.scene.add(api.group); api.group.rotation.y = Math.PI / 2; api.group.updateMatrixWorld(true);              // sheet pose: bow to the north (-Z), starboard to the east, lit by the sea_day sun
  const box = new THREE.Box3().setFromObject(api.group); box.min.y = 0;                                     // frame the part above the water
  const SH = { cx: 0, cz: 0, half: 150, dist: 600, bias: -.0006, normalBias: .12 };
  const REST = { turret: [0, 0, 0, 0], elev: [0, 0, 0, 0], recoil: [0, 0, 0, 0], heel: 0, trim: 0, rudder: 0, jam: 0, props: 0, wet: 0 };
  const wake = (v = 10) => { sea.trail({ id: 'wake', pts: SEA.linePts({ x: 0, z: 0, yaw: 0, v, ageMax: 150, step: 1 }), width: 30, spread: .25, fade: 140 }); sea.hull({ id: 'ship', pos: [0, 0, 0], yaw: 0, len: 251, beam: 36, speed: v }); };
  const views = [
    { pos: [300, 14, -480], look: [-5, 12, 0], fov: 40, state: 'sea_grey' },
    { pos: [-330, 70, 420], look: [0, 10, 0], fov: 40, state: 'sea_grey' },
    { pos: [-40, 700, 0], look: [0, 0, 0], fov: 21, state: 'sea_grey' },
    { pos: [520, 14, 0], look: [0, 16, 0], fov: 12, state: 'sea_grey' },
    { pos: [-140, -6.5, 27], look: [-102, -5.6, 0], fov: 50, state: 'sea_grey', set: () => { sea.group.visible = false; } },
    { pos: [110.374, 6.5, -105.88], look: [44.816, 26, -53.773], fov: 64.84, state: 'sea_day', set: () => { api.group.rotation.y = .876; api.set({ elev: [.15, .15, 0, 0] }); } },
    { pos: [25.272, 28.4, -22.628], look: [20.428, 28.4, -7.378], fov: 36.2, state: 'sea_dawn', set: () => { api.group.rotation.y = 1.276; api.set({ jam: 1 }); } },
    { pos: [22.756, 26.311, 22.242], look: [27.875, 26.66, 12.487], fov: 54.76, state: 'sea_storm', set: () => api.set({ wet: 1 }) },
    { pos: [175, 13, 205], look: [-15, 15, 0], fov: 40, state: 'sea_storm', set: () => { api.set({ wet: 1, turret: [1.3, 1.3, 1.3, 1.3], elev: [.22, .22, .22, .22] }); wake(10); } },
    { pos: [-88, -7.5, 21], look: [-110, -5.2, 2], fov: 52, state: 'sea_under', set: () => { api.set({ jam: 1, props: 1.1 }); wake(6);
      sea.bubbles({ id: 'props', pos: [-104, -6.5, 0], radius: 2.5, rate: .6, height: 6, count: 260 }); sea.bubbles({ id: 'rud', pos: [-112, -7, 6], radius: 1.5, rate: .5, height: 7, count: 140 }); } },
    { pos: [260, 110, 460], look: [-20, 0, -80], fov: 40, state: 'sea_dawn', set: () => { api.set({ heel: .12, jam: 1, rudder: -.21 });
      sea.trail({ id: 'circle', pts: SEA.circlePts({ cx: 0, cz: -220, R: 220, aNow: Math.PI / 2, om: .4, ageMax: 15, step: .04 }), width: 70, spread: 1.5, fade: 26, skew: .8 });
      sea.set({ slick: [0, -220, 198, 1] }); sea.hull({ id: 'ship', pos: [0, 0, 0], yaw: 0, len: 251, beam: 36, speed: 8 }); } },
  ];
  // the sheet (t < 4, sea_day) shows the ship with its bow to the north, so the morning sun from the east lights the starboard side the cameras see;
  // the strip and all other views keep yaw 0 (bow east), as the reference views
  const sc = await showcase(ctx, api.group, { state: 'sea_day', front: '-z', ground: false, figure: false, box, strip: ['sea_grey', 'sea_storm', 'sea_dawn'], views,
    onView: (i, v) => { sea.clear(); sea.set({ split: 0, state: v.state }); sea.group.visible = true; api.group.rotation.y = i < 4 ? Math.PI / 2 : 0; api.set(REST); } });
  for (const v of sc.views) v.shadow = v.shadow || SH;
  for (const v of sc.views.slice(4, 7)) { v.pos = [-v.pos[2], v.pos[1], v.pos[0]]; v.look = [-v.look[2], v.look[1], v.look[0]]; }   // strip: yaw 0 and the camera turned with it = the same angle on the ship as t = 0
  return sc;
}
