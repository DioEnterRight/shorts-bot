// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_press.js: the PRESS HALL of the newspaper building (part of sets/news.js; local coordinates: PRESS x −20…20, z 33…50, y 0…7).
// Hero = a web-offset rotary press built part by part: reel stands with paper reels (z ≈ 46.5) → 3 printing towers (x 11, 5, −1; cylinders along X: blanket,
// plate, CMYK inking rollers, ink ducts) → the paper web (its print moves with t) up each tower, over 45° turner bars onto the superstructure → the former
// (triangle) → the folder (x ≈ −5.5) → the delivery conveyor with a shingled stream of folded papers (toward −Z, then west) → the stacker and bundles on pallets.
// Around it: catwalk with yellow railings, control desk with three screens, inspection table, ceiling girders, pipes, hanging lamps (× U.lamps), wall signs
// (safety board, ear protection, no smoking, EXIT), lockers, fire extinguishers, ink drums, cable runs, a clock.
// At the end of the conveyor stands an inspection desk with a sloped top: the headline sheet (front page 1) slides out onto it, front page 2 can land on top.
// buildPress(K) → { pages: { front1, front2 } (pos, normal, up, w, h of the resting sheets), spots }. Animated by K.state (sets/news.js set()):
//   headline 0…1 (front page 1 slides onto the desk; 0 = hidden, 1 = resting; the film used 0.62 s), second 0…1 (front page 2), edition 1 | 2 (copies on the conveyor).
import * as THREE from 'three';
import { V, M, C, tone, mixc, bbox, cyl, revolve, ribbon, PLANE, E, CH, Soup, TAU, clamp, sst, hash, lerp } from './news_kit.js';
import { drawFront, rollerTex, reelSide, canvas, ctex } from './news_tex.js';

const easeOut = (t, p = 3) => 1 - Math.pow(1 - clamp(t), p);
function triGeo(a, b, c, uv = [[0, 0], [1, 0], [.5, 1]]) {
  const n = V().subVectors(b, a).cross(V().subVectors(c, a)).normalize(), g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z], 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv.flat(), 2)); return g;
}
const quadGeo = (a, b, c, d, uv) => { const g1 = triGeo(a, b, c, [uv[0], uv[1], uv[2]]), g2 = triGeo(a, c, d, [uv[0], uv[2], uv[3]]); return [g1, g2]; };

export function buildPress(K) {
  const { S, L, PAL } = K, R = K.rng(9001), ZC = L.P.press.z, HO = L.P.headlineOut;
  const frameC = C('#2e6a86'), frameD = C('#24556c'), guard = C(PAL.amber), steel = C('#a7adb3'), dark = C('#2b2d31'), black = C('#1d1d20'), white = C('#f2efe6');
  const TW = [11, 5, -1], HF = 1.6, CY = [1.15, 2.1, 3.05, 4.0], INKS = ['#2a2a2e', '#1b95d2', '#d2287a', '#efc12c'];
  const VW = 2.4, PG = 1.2, by = 1.42;                           // by = height of the delivery conveyor; VW = web speed (m/s), PG = length of one print tile (m)

  // ── cylinders as instances (axis X or Z), rotation = pure function of t ─────────────────────
  const rolls = [];
  const roll = (type, x, y, z, w, col = '#ffffff', axis = 'x') => rolls.push({ type, p: V(x, y, z), w, col: C(col), axis });
  const steelTex = ctex(rollerTex(K.rng(5))), inkTex = ctex(rollerTex(K.rng(6), true)); steelTex.wrapS = inkTex.wrapS = THREE.RepeatWrapping;
  const mSteel = new THREE.MeshStandardMaterial({ map: steelTex, roughness: .42, metalness: .5 }), mInk = new THREE.MeshStandardMaterial({ map: inkTex, roughness: .55, metalness: 0 });
  const GEO = { blanket: cyl(.18, 2.95, 28, .012), plate: cyl(.18, 2.95, 28, .012), ink: cyl(.07, 2.9, 16, .008), guide: cyl(.09, 2.75, 18, .01), former: cyl(.08, 2.6, 16, .01), reelArm: cyl(.05, 2.9, 10, .005) };
  const MAT = { blanket: mInk, plate: mSteel, ink: mInk, guide: mSteel, former: mSteel, reelArm: mSteel };

  // ── TOWERS ──────────────────────────────────────────────────────────────────────
  const ωb = VW / .18;
  TW.forEach((xc, ti) => {
    for (const s of [-1, 1]) {
      const x = xc + s * HF;
      S.satinIn.box(x, 2.5, ZC, .25, 4.75, 3.0, frameC, .05);
      S.satinIn.box(x + s * .17, 2.0, ZC + .35, .1, 3.6, 1.6, frameD, .04);                  // gear cover (outer side)
      for (const y of CY) for (const dz of [-.56, -.19, .19, .56]) { S.satinIn.add(cyl(.2, .12, 18, .02), M(x + s * .16, y, ZC + dz, 0, 0, Math.PI / 2), frameD); S.steelIn.add(cyl(.07, .06, 10), M(x + s * .24, y, ZC + dz, 0, 0, Math.PI / 2), steel); }
      for (let k = 0; k < 6; k++) S.steelIn.add(cyl(.025, .03, 6), M(x - s * .14, .5 + k * .8, ZC - 1.45, 0, 0, Math.PI / 2), steel);   // bolts on the frame face
      S.plainIn.box(x - s * .02, 3.6, ZC - 1.505, .2, .32, .01, C('#f2c230'), .003);          // warning stripe
    }
    S.satinIn.box(xc, 4.95, ZC, 2 * HF + .3, .2, 3.0, frameD, .04);                            // tower crown
    S.satinIn.box(xc, .12, ZC, 2 * HF + .9, .24, 3.4, C('#3a3d42'), .04);                      // base
    K.S.labels.add(PLANE, M(xc, 4.95, ZC - 1.505, 0, Math.PI, 0, 1.4, .18, 1), C('#ffffff'), null, K.unitPlate(ti + 1));
    K.S.labels.add(PLANE, M(xc - HF - .14, 3.15, ZC - 1.51, 0, Math.PI, 0, .5, .36, 1), C('#ffffff'), null, K.danger);
    CY.forEach((y, k) => {
      const ink = INKS[k], bl = mixc('#3a4250', ink, .25);
      for (const s of [-1, 1]) {                                   // s = −1 front side (toward the street), +1 back
        roll('blanket', xc, y, ZC + s * .19, s < 0 ? -ωb : ωb, '#' + bl.getHexString());
        roll('plate', xc, y, ZC + s * .565, s < 0 ? ωb : -ωb);
        roll('ink', xc, y + .17, ZC + s * .8, s < 0 ? -ωb * 2.6 : ωb * 2.6, ink); roll('ink', xc, y - .17, ZC + s * .8, s < 0 ? -ωb * 2.6 : ωb * 2.6, ink);
        roll('ink', xc, y, ZC + s * .93, s < 0 ? ωb * 2.6 : -ωb * 2.6, ink); roll('ink', xc, y + .08, ZC + s * 1.06, s < 0 ? -ωb * 2.2 : ωb * 2.2, ink);
        S.satinIn.box(xc, y - .04, ZC + s * 1.2, 2.95, .16, .2, frameD, .02);               // ink duct
        S.plainIn.box(xc, y + .045, ZC + s * 1.2, 2.85, .02, .14, C(ink), .005);
        for (let z = 0; z < 12; z++) S.satinIn.box(xc - 1.35 + z * .245, y + .07, ZC + s * 1.3, .05, .06, .04, C('#5a5e66'), .01);   // ink-zone screws
      }
    });
    roll('guide', xc, .45, ZC + .09, -VW / .09); roll('guide', xc, 4.78, ZC - .09, -VW / .09);
    roll('guide', xc, 1.26, 45.2, VW / .09); roll('guide', xc, .47, 43.75, -VW / .09);
    // control panel on a post by the tower (buttons, blinking LEDs)
    const px = xc - HF - .55, pz = ZC - 1.75;
    S.satinIn.add(cyl(.04, 1.1, 8), M(px, .55, pz), dark); S.satinIn.box(px, 1.3, pz, .42, .5, .16, C('#3a3d42'), .03, null, 0, -.2);
    for (let i = 0; i < 6; i++) S.plainIn.add(cyl(.025, .02, 10), M(px - .14 + (i % 3) * .14, 1.4 - Math.floor(i / 3) * .14, pz - .085, Math.PI / 2 - .2, 0, 0), C(['#3fbf6a', '#d6332b', '#f2a93b', '#e9e5dc', '#1f6fd0', '#3fbf6a'][i]), E(['#59ff8c', '#ff4030', '#ffb040', '#ffffff', '#5aa0ff', '#59ff8c'][i], 1.6, i % 2 ? CH.BLA : CH.BLB));
  });
  // ── REEL STANDS and paper reels (they turn), spare reels in wrapping
  const reelMats = { side: new THREE.MeshStandardMaterial({ map: ctex(canvas(256, 32, (g, w, h) => { g.fillStyle = '#f1ede4'; g.fillRect(0, 0, w, h); for (let i = 0; i < 30; i++) { g.fillStyle = `rgba(150,140,120,${.04 + R() * .08})`; g.fillRect(R() * w, 0, 1, h); } g.fillStyle = '#b08a5a'; g.fillRect(w * .3, 0, 10, h); })), roughness: .8 }),
    cap: new THREE.MeshStandardMaterial({ map: ctex(reelSide(K.rng(8))), roughness: .85 }) };
  const reels = [];
  TW.forEach((xc, ti) => {
    const rr = .6 - ti * .07, g = new THREE.Group(), side = new THREE.Mesh(revolve([[rr, -1.3], [rr, 1.3]], 40), reelMats.side);
    side.rotation.z = -Math.PI / 2; g.add(side);
    for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.CircleGeometry(rr, 40), reelMats.cap); c.position.x = s * 1.3; c.rotation.y = s * Math.PI / 2; g.add(c); }
    g.position.set(xc, .75, 46.5); g.traverse(o => { o.castShadow = o.receiveShadow = true; }); K.add(g); reels.push({ g, w: -VW / rr });
    for (const s of [-1, 1]) { S.satinIn.add(bbox(.16, 1.2, .5, .03), M(xc + s * 1.48, .55, 46.5, -.3, 0, 0), frameC); S.satinIn.add(bbox(.16, 1.2, .5, .03), M(xc + s * 1.48, .55, 46.5, .3, 0, 0), frameC); S.steelIn.add(cyl(.12, .2, 14), M(xc + s * 1.42, .75, 46.5, 0, 0, Math.PI / 2), steel); }
    S.satinIn.box(xc, .08, 46.5, 3.4, .16, 1.6, C('#3a3d42'), .03);
    // web from the reel to the tower: up over a guide roller, down under the dancer roller, to the bottom roller of the tower, up the tower, forward over the top roller
    const pts = [[.75 + rr, 46.5], [1.35, 45.2], [.38, 43.75], [.36, ZC + .09], [.45, ZC], [4.78, ZC], [4.87, ZC - .09]].map(([y, z]) => V(xc, y, z));
    K.web.push(ribbon(pts, V(1, 0, 0), VW, PG, ti * .37));
  });
  for (let i = 0; i < 6; i++) {          // spare reels (brown wrapping, label)
    const x = 15.2 + (i % 3) * 1.25, z = i < 3 ? 47.6 : 49.0, y = .62;
    S.plainIn.add(cyl(.6, 1.0, 28, .03), M(x, y, z, Math.PI / 2, 0, 0), tone('#b08a5a', R, .06)); S.plainIn.add(cyl(.18, 1.02, 14), M(x, y, z, Math.PI / 2, 0, 0), C('#5a4430'));
    K.S.labelsIn.add(PLANE, M(x, y + .1, z - .512, 0, Math.PI, 0, .3, .2, 1), C('#ffffff'), null, K.reelLabel);
  }
  // ── SUPERSTRUCTURE: 45° turner bars, horizontal webs to the west, former (triangle), posts and catwalk
  const yA = 4.87, z0 = 39.8, xF = -2.9;
  TW.forEach((xc, ti) => {
    const yB = 5.05 + ti * .13, a = xc - 1.2, b = xc + 1.2, v0 = ti * .37 + 3.6;
    K.webQuads.push(...quadGeo(V(a, yA, ZC - .09), V(b, yA, ZC - .09), V(b, yA, z0 + 1.2), V(a, yA, z0 - 1.2), [[0, v0], [2, v0], [2, v0 + (ZC - .09 - z0 - 1.2) / PG], [0, v0 + (ZC - .09 - z0 + 1.2) / PG]]));
    const v1 = v0 + 2.4 / PG, L0 = (a - xF) / PG, L1 = (b - xF) / PG;
    K.webQuads.push(...quadGeo(V(a, yB, z0 - 1.2), V(b, yB, z0 + 1.2), V(xF, yB, z0 + 1.2), V(xF, yB, z0 - 1.2), [[0, v1], [2, v1], [2, v1 + L1], [0, v1 + L0]]));
    S.steelIn.rod(V(a - .12, (yA + yB) / 2, z0 - 1.32), V(b + .12, (yA + yB) / 2, z0 + 1.32), .06, steel, 12);
    for (const p of [V(a - .12, 0, z0 - 1.32), V(b + .12, 0, z0 + 1.32)]) S.satinIn.rod(V(p.x, (yA + yB) / 2, p.z), V(p.x, 5.95, p.z), .035, frameD, 0);
  });
  // superstructure posts and beams
  for (const x of [13.2, 7.9, 2.1, -3.0]) for (const z of [38.3, 43.2]) S.satinIn.box(x, 2.95, z, .2, 5.9, .2, frameC, .03);
  for (const z of [38.3, 43.2]) S.satinIn.box(5.1, 5.85, z, 16.6, .2, .22, frameD, .03);
  S.satinIn.box(5.1, 5.85, 40.75, 16.6, .12, .12, frameD, .02);
  // former and web inlet
  const fz0 = z0 - 1.2, fz1 = z0 + 1.2;
  roll('former', -3.32, 5.43, z0, VW / .08, '#ffffff', 'z');
  for (let ti = 0; ti < 3; ti++) { const yB = 5.05 + ti * .13; K.webQuads.push(...quadGeo(V(xF, yB, fz0), V(xF, yB, fz1), V(-3.32, 5.51, fz1), V(-3.32, 5.51, fz0), [[0, 0], [2, 0], [2, .3], [0, .3]])); }
  const fA = V(-3.42, 5.38, fz0), fB = V(-3.42, 5.38, fz1), fC = V(-4.3, 3.56, z0);
  S.steelIn.add(triGeo(fA, fB, fC), M(), steel); S.steelIn.add(triGeo(fB, fA, fC), M(-.012, -.006, 0), steel);
  K.webQuads.push(triGeo(V(-3.435, 5.39, fz0), V(-3.435, 5.39, fz1), V(-4.316, 3.57, z0), [[0, 1], [2, 1], [1, 2.6]]));
  K.webQuads.push(...quadGeo(V(-4.316, 3.57, z0 - .3), V(-4.316, 3.57, z0 + .3), V(-4.32, 3.42, z0 + .3), V(-4.32, 3.42, z0 - .3), [[0, 0], [1, 0], [1, .1], [0, .1]]));
  for (const z of [fz0 - .1, fz1 + .1]) S.satinIn.rod(V(-3.42, 5.38, z), V(-3.42, 5.95, z), .04, frameD, 0);
  // ── FOLDER (x −7.4…−3.4): cabinet, doors with small windows, turning wheel, delivery
  const fx0 = -7.4, fx1 = -3.4, fzA = 38.3, fzB = 41.3, fy = 3.45;
  S.satinIn.box((fx0 + fx1) / 2, .12, (fzA + fzB) / 2, fx1 - fx0 + .5, .24, fzB - fzA + .5, C('#3a3d42'), .04);
  S.satinIn.box((fx0 + fx1) / 2, (fy + .24) / 2, (fzA + fzB) / 2, fx1 - fx0, fy - .24, fzB - fzA, frameC, .06);
  S.satinIn.box((fx0 + fx1) / 2, fy + .1, (fzA + fzB) / 2, fx1 - fx0 - .3, .2, fzB - fzA - .3, frameD, .04);
  for (const [a, b] of [[fx0 + .25, -5.5], [-5.3, fx1 - .25]]) {
    S.satinIn.box((a + b) / 2, 2.15, fzA - .03, b - a, 2.1, .06, frameD, .03); S.plainIn.box((a + b) / 2, 3.17, fzA - .065, b - a, .06, .02, guard, .005); S.plainIn.box((a + b) / 2, 1.13, fzA - .065, b - a, .06, .02, guard, .005);
    S.plainIn.box((a + b) / 2, 2.45, fzA - .065, (b - a) * .6, .6, .02, C('#1a2026'), .01);
    S.steelIn.box(b - .25, 1.9, fzA - .09, .06, .3, .05, steel, .01);
  }
  S.plainIn.box(-6.5, by, fzA - .02, .7, .3, .06, black, .02);                                   // delivery slot
  K.S.labelsIn.add(PLANE, M(-5.4, 3.0, fzA - .041, 0, Math.PI, 0, 1.9, .26, 1), C('#ffffff'), null, K.folderPlate);
  K.S.labelsIn.add(PLANE, M(fx0 - .031, 2.7, 39.8, 0, -Math.PI / 2, 0, 2.4, .5, 1), C('#ffffff'), null, K.ledgerPaint);
  const wheel = (() => { const s = new Soup(); s.add(cyl(.62, .08, 32, .02), M(0, 0, 0, 0, 0, Math.PI / 2), frameD); s.add(cyl(.12, .14, 16), M(0, 0, 0, 0, 0, Math.PI / 2), steel); for (let k = 0; k < 8; k++) s.add(bbox(.06, .5, .1, .015), M(-.05, Math.cos(k / 8 * TAU) * .32, Math.sin(k / 8 * TAU) * .32, k / 8 * TAU, 0, 0), guard); return s.mesh(K.mat.satinIn); })();
  wheel.position.set(fx0 - .06, 1.6, 40.3); K.add(wheel);
  S.satinIn.add(cyl(.7, .03, 32), M(fx0 - .02, 1.6, 40.3, 0, 0, Math.PI / 2), C('#3a3d42'));
  // ── CATWALK in front of the towers (grating, yellow railing), stairs on the east, supports
  const cy0 = 2.55, cz0 = 39.3, cz1 = 40.15, cxa = -3.0, cxb = 13.4;
  S.satinIn.box((cxa + cxb) / 2, cy0 - .03, (cz0 + cz1) / 2, cxb - cxa, .06, cz1 - cz0, C('#6b7078'), .01);
  for (let x = cxa; x < cxb; x += .1) S.satinIn.box(x + .05, cy0 + .002, (cz0 + cz1) / 2, .015, .01, cz1 - cz0 - .04, C('#555a62'), 0);
  for (let x = cxa; x <= cxb + .01; x += 1.64) { S.plainIn.box(x, cy0 + .53, cz0 + .03, .05, 1.06, .05, guard, .01); S.satinIn.box(x, cy0 / 2, cz0 + .1, .1, cy0, .1, frameD, .02); }
  for (const y of [.55, 1.05]) S.plainIn.box((cxa + cxb) / 2, cy0 + y, cz0 + .03, cxb - cxa, .045, .05, guard, .01);
  S.plainIn.box((cxa + cxb) / 2, cy0 + .06, cz0 + .02, cxb - cxa, .1, .02, guard, .005);
  for (let k = 0; k < 13; k++) { const x = cxb + .1 + k * .21, y = cy0 - (k + 1) * .196; S.satinIn.box(x + .1, y, (cz0 + cz1) / 2, .25, .04, cz1 - cz0, C('#6b7078'), .01); }
  for (const z of [cz0 + .02, cz1 - .02]) { S.satinIn.rod(V(cxb, cy0, z), V(cxb + 2.85, 0, z), .05, frameD, 0); S.plainIn.rod(V(cxb, cy0 + 1.05, z), V(cxb + 2.85, 1.05, z), .025, guard, 8); }

  // ── DELIVERY CONVEYOR: from −6.5 / 38.3 south → a bend to the west → along z 36.9 to the stacker; a shingled stream of copies (instances)
  const path = [{ a: V(-6.5, 0, 38.25), b: V(-6.5, 0, 37.5) }, { c: V(-7.1, 0, 37.5), r: .6 }, { a: V(-7.1, 0, 36.9), b: V(-14.7, 0, 36.9) }];
  const L1 = .75, L2 = .6 * Math.PI / 2, L3 = 7.6, LT = L1 + L2 + L3;
  const at = s => { s = ((s % LT) + LT) % LT;
    if (s < L1) return { p: V(-6.5, by, 38.25 - s), d: V(0, 0, -1) };
    if (s < L1 + L2) { const f = -(s - L1) / .6; return { p: V(-7.1 + .6 * Math.cos(f), by, 37.5 + .6 * Math.sin(f)), d: V(Math.sin(f), 0, -Math.cos(f)) }; }
    return { p: V(-7.1 - (s - L1 - L2), by, 36.9), d: V(-1, 0, 0) }; };
  for (let s = 0; s < LT; s += .02) { const q = at(s); S.plainIn.box(q.p.x, by - .03, q.p.z, .03, .05, .03, C('#26272b'), 0); }   // belt (dense segments form a surface)
  for (let s = 0; s < LT; s += .025) { const q = at(s), sx = q.d.z, zParam = -q.d.x; for (const k of [-1, 1]) S.satinIn.box(q.p.x + sx * k * .29, by + .045, q.p.z + zParam * k * .29, .022, .03, .022, Math.floor(s / .5) % 4 ? C('#8a9097') : guard, 0); }
  for (let s = .3; s < LT; s += 1.4) { const q = at(s), sx = q.d.z, zParam = -q.d.x; for (const k of [-1, 1]) S.satinIn.box(q.p.x + sx * k * .28, (by - .06) / 2, q.p.z + zParam * k * .28, .06, by - .06, .06, C('#5a5e66'), .01); }
  S.satinIn.box(-10.9, by - .1, 36.9, 7.6, .1, .62, C('#4a4e55'), .02); S.satinIn.box(-6.5, by - .1, 37.85, .62, .1, .9, C('#4a4e55'), .02);
  // copies on the belt
  const tex1 = ctex(canvas(1400, 2100, (g, w, h) => drawFront(g, w, h, K.front1, K.rng(101)))), tex2 = ctex(canvas(1400, 2100, (g, w, h) => drawFront(g, w, h, K.front2, K.rng(102))));
  tex1.anisotropy = tex2.anisotropy = 16;
  const nCopy = Math.floor(LT / .09), copyTop = new THREE.PlaneGeometry(.38, .29); copyTop.rotateX(-Math.PI / 2); { const uv = copyTop.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, .5 + uv.getY(i) * .5); }
  const copyMat = new THREE.MeshStandardMaterial({ map: tex1, roughness: .8 });
  const copies = new THREE.InstancedMesh(copyTop, copyMat, nCopy), bodies = new THREE.InstancedMesh(bbox(.38, .014, .29, .003), new THREE.MeshStandardMaterial({ color: '#ebe6da', roughness: .85 }), nCopy);
  copies.receiveShadow = bodies.receiveShadow = bodies.castShadow = true; copies.frustumCulled = bodies.frustumCulled = false; K.add(copies); K.add(bodies);
  // ── INSPECTION DESK at the delivery (30° sloped top, rail, lamp, chute from the belt): front page 1 comes out here (front page 2 later)
  const n = V(0, Math.cos(Math.PI / 6), -Math.sin(Math.PI / 6)), up = V(0, Math.sin(Math.PI / 6), Math.cos(Math.PI / 6)), deskQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 6, 0, 0));
  const dc = HO.clone().addScaledVector(n, -.022), dM = new THREE.Matrix4().compose(dc, deskQ, V(1, 1, 1));
  S.satinIn.add(bbox(.95, .04, .82, .012), dM, C('#4a5058'));
  S.plainIn.add(bbox(.88, .006, .74, .002), new THREE.Matrix4().compose(HO.clone().addScaledVector(n, -.001), deskQ, V(1, 1, 1)), C('#a9aba9'));   // matte desk top
  const lo = HO.clone().addScaledVector(up, -.41).addScaledVector(n, .01); S.steelIn.add(bbox(.95, .05, .03, .01), new THREE.Matrix4().compose(lo, deskQ, V(1, 1, 1)), steel);
  for (const sx of [-.42, .42]) for (const [dz, top] of [[-.3, .92], [.25, 1.3]]) S.satinIn.box(HO.x + sx, top / 2, HO.z + dz, .05, top, .05, dark, .01);
  S.satinIn.box(HO.x, .35, HO.z, .9, .04, .6, dark, .01);
  // chute from the end of the belt to the desk
  const ch0 = V(HO.x, by + .05, 37.35), ch1 = HO.clone().addScaledVector(up, .42).addScaledVector(n, .02);
  { const d = V().subVectors(ch1, ch0), len = d.length(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, -1), d.clone().normalize()); const mid = V().addVectors(ch0, ch1).multiplyScalar(.5);
    S.steelIn.add(bbox(.5, .02, len, .005), new THREE.Matrix4().compose(mid, q, V(1, 1, 1)), steel);
    for (const k of [-1, 1]) S.steelIn.add(bbox(.02, .08, len, .005), new THREE.Matrix4().compose(mid.clone().add(V(k * .25, .04, 0)), q, V(1, 1, 1)), steel); }
  // lamp over the desk
  const lp = V(HO.x + .35, 1.95, HO.z - .15);
  S.satinIn.rod(V(HO.x + .45, 1.3, HO.z + .32), V(HO.x + .45, 1.95, HO.z + .1), .02, dark, 8); S.satinIn.rod(V(HO.x + .45, 1.95, HO.z + .1), lp, .018, dark, 8);
  S.satinIn.add(revolve([[0, 0], [.13, 0], [.11, .1], [.04, .16], [0, .17]], 16), M(lp.x, lp.y - .1, lp.z), C('#2f6d8a'));
  S.plainIn.add(cyl(.11, .01, 16), M(lp.x, lp.y - .1, lp.z), C('#fff8e6'), E('#fff1d6', 5, CH.CONST));
  const deskLight = new THREE.PointLight('#fff0d8', .3, 2.5, 2); deskLight.position.set(lp.x, lp.y - .15, lp.z); K.add(deskLight);
  // small things on the desk: loupe, ruler, colour scale
  S.plainIn.add(bbox(.03, .006, .32, .002), new THREE.Matrix4().compose(HO.clone().addScaledVector(up, -.05).add(V(.36, 0, 0)).addScaledVector(n, .005), deskQ, V(1, 1, 1)), C('#c9ccd0'));
  S.plainIn.add(cyl(.045, .01, 16), new THREE.Matrix4().compose(HO.clone().addScaledVector(up, .2).add(V(.36, 0, 0)).addScaledVector(n, .01), deskQ, V(1, 1, 1)), C('#20242a'));
  // front pages (printed face, paper back); position and slide from the progress values in K.state
  const pageGeo = new THREE.PlaneGeometry(.40, .60), backGeo = new THREE.PlaneGeometry(.40, .60); backGeo.rotateY(Math.PI); backGeo.translate(0, 0, -.0008);
  const mkPage = tex => { const g = new THREE.Group(), a = new THREE.Mesh(pageGeo, new THREE.MeshStandardMaterial({ map: tex, color: '#d9d4c9', roughness: .82 })), b = new THREE.Mesh(backGeo, new THREE.MeshStandardMaterial({ color: '#e9e4d8', roughness: .85 })); g.add(a, b); a.receiveShadow = b.receiveShadow = true; a.castShadow = true; K.add(g); return g; };
  const page1 = mkPage(tex1), page2 = mkPage(tex2), pq = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 3, Math.PI, 0, 'XYZ'));
  const rest1 = HO.clone().addScaledVector(n, .004), rest2 = HO.clone().addScaledVector(n, .008).add(V(.035, 0, 0)).addScaledVector(up, -.015);
  const placePage = (g, k, rest, spin) => {
    if (!(k > 0)) { g.visible = false; return; } k = Math.min(k, 1); g.visible = true; const e = easeOut(k, 3);
    g.position.copy(rest).addScaledVector(up, .62 * (1 - e)).addScaledVector(n, .02 * Math.sin(Math.PI * clamp(k)));
    g.quaternion.copy(pq).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), spin * e + .05 * (1 - e) * Math.sin(k * 11)));
  };
  // ── STACKER, bundles on pallets
  const sx0 = -16.0;
  S.satinIn.box(sx0, 1.25, 36.9, 2.4, 2.5, 1.9, frameC, .06); S.plainIn.box(sx0 + .4, 1.5, 35.94, 1.0, 1.0, .02, C('#1a2026'), .01);
  S.satinIn.box(sx0, 2.6, 36.9, 2.6, .2, 2.1, frameD, .04); S.plainIn.box(sx0 - .6, 1.6, 35.93, .6, .5, .02, C('#283038'), .005);
  for (let k = 0; k < 6; k++) S.plainIn.box(sx0 + .4, 1.05 + k * .05, 36.5, .38, .045, .3, C('#ebe6da'), .003);
  for (let x = sx0 - 1.1; x < sx0 + 1.1; x += .14) S.steelIn.add(cyl(.035, .7, 10), M(x, .62, 35.6, 0, 0, Math.PI / 2 * 0), steel);
  const bundle = (x, y, z, yaw) => { S.plainIn.add(bbox(.38, .3, .3, .01), M(x, y + .15, z, 0, yaw, 0), tone('#ebe6da', R, .03)); for (const d of [-.1, .1]) S.plainIn.add(bbox(.02, .305, .305, .002), M(x + Math.cos(yaw) * d, y + .15, z - Math.sin(yaw) * d, 0, yaw, 0), C('#f7f7f2')); K.S.labelsIn.add(PLANE, M(x, y + .302, z, -Math.PI / 2, 0, yaw, .36, .28, 1), C('#ffffff'), null, K.bundleTop); };
  for (const px of [-18.0, -15.4]) {
    for (let k = 0; k < 4; k++) S.plainIn.box(px, .07, 33.9 + k * .27, 1.2, .14, .1, C('#b48c5c'), .01);
    S.plainIn.box(px, .16, 34.3, 1.2, .04, 1.0, C('#c49c68'), .01);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) for (let l = 0; l < 2 + ((i + j + (px > -16 ? 1 : 0)) % 2); l++) bundle(px - .4 + i * .4, .18 + l * .305, 33.95 + j * .33, (hash(i + px, j + l) - .5) * .12);
  }
  // ── PRESS CONTROL DESK (screens, buttons), inspection table
  {
    const cx = 13.6, cz = 36.7;
    S.satinIn.box(cx, .45, cz, 2.2, .9, .8, C('#3a3d42'), .04); S.satinIn.add(bbox(2.2, .06, .7, .02), M(cx, .98, cz - .02, -.35, 0, 0), C('#4a4e55'));
    for (let i = 0; i < 3; i++) { S.satinIn.box(cx - .72 + i * .72, 1.48, cz + .3, .66, .42, .05, C('#26282c'), .02); K.S.screens.add(PLANE, M(cx - .72 + i * .72, 1.48, cz + .27, 0, Math.PI, 0, .6, .36, 1), C('#ffffff'), null, K.pressScreen(i)); }
    for (let i = 0; i < 24; i++) S.plainIn.add(cyl(.018, .015, 8), M(cx - .9 + (i % 12) * .16, 1.01 + Math.floor(i / 12) * .07, cz - .12 - Math.floor(i / 12) * .1, -.35, 0, 0), C(['#3fbf6a', '#d6332b', '#e9e5dc', '#f2a93b'][i % 4]), i % 3 === 0 ? E(['#59ff8c', '#ff4030', '#ffffff', '#ffb040'][i % 4], 1.2, i % 2 ? CH.BLA : CH.BLB) : null);
    S.satinIn.add(cyl(.22, .05, 16), M(cx + .9, .55, cz - .75), dark); S.satinIn.add(cyl(.03, .5, 8), M(cx + .9, .28, cz - .75), dark);
    const vx = 16.6; S.satinIn.box(vx, .45, cz, 1.3, .9, .8, C('#3a3d42'), .04); S.plainIn.add(bbox(1.2, .02, .7, .005), M(vx, .95, cz, -.3, 0, 0), C('#f4f2ea'), E('#ffffff', .25, CH.CONST));
    for (let k = 0; k < 3; k++) S.plainIn.add(bbox(.38, .006, .29, .002), M(vx - .35 + k * .36, .97, cz + (k - 1) * .02, -.3, (k - 1) * .1, 0), C('#efe9dc'));
    S.satinIn.rod(V(vx, .95, cz + .4), V(vx, 1.9, cz + .2), .025, dark, 8); S.satinIn.box(vx, 1.88, cz - .05, .9, .05, .14, dark, .01); S.plainIn.box(vx, 1.85, cz - .05, .84, .01, .1, C('#fff8e6'), .003, E('#fff1d6', 3, CH.CONST));
  }
  // ── CEILING: I-girders (along Z under every pier), cross beams, pipes, cable trays, hanging lamps
  const girder = C('#7f8f93');
  for (let i = 1; i <= 10; i++) { const x = K.BAYS[i]; S.satinIn.box(x, 6.08, 41.3, .32, .04, 17.3, girder, .01); S.satinIn.box(x, 6.39, 41.3, .03, .6, 17.3, girder, .005); S.satinIn.box(x, 6.68, 41.3, .32, .04, 17.3, girder, .01); }
  for (const z of [36.2, 45.8]) S.satinIn.box(0, 6.45, z, 40, .4, .2, girder, .01);
  S.plasterIn.box(0, 6.69, 41.3, 40, .02, 17.4, C('#d8d4ca'), 0);
  for (let i = 1; i < 10; i++) for (const z of [33.4, 38.8, 44.2, 49.4]) S.satinIn.box((K.BAYS[i] + K.BAYS[i + 1]) / 2, 6.62, z, .9, .1, .5, C('#c3c6ca'), .01);
  for (const z of [33.8, 48.8]) { S.steelIn.add(cyl(.32, 39.5, 20), M(0, 5.75, z, 0, 0, Math.PI / 2), C('#b8bcc0')); for (let x = -18; x < 19; x += 4.44) S.steelIn.add(cyl(.335, .08, 20), M(x, 5.75, z, 0, 0, Math.PI / 2), C('#9a9ea4')); }
  for (const z of [35.0, 47.5]) { S.satinIn.box(0, 6.0, z, 39.5, .08, .45, C('#6a6f76'), .01); for (let x = -19.5; x < 19.6; x += 1.5) S.satinIn.box(x, 6.18, z, .04, .3, .04, C('#6a6f76'), 0); }
  for (const x of [-17.8, -13.3, -8.9, -4.4, 0, 4.4, 8.9, 13.3, 17.8]) for (const z of [36.0, 47.0]) {
    S.satinIn.rod(V(x, 6.7, z), V(x, 5.6, z), .015, dark, 6);
    S.satinIn.add(revolve([[.06, 0], [.42, 0], [.42, .02], [.2, .32], [.08, .4], [0, .42]], 20), M(x, 5.3, z), C('#3a4046'));
    S.plainIn.add(cyl(.38, .015, 20), M(x, 5.31, z), C('#fffaf0'), E('#fff3dc', 3.6, CH.LAMPS));
  }
  // ── WALLS: signs, clock, lockers, fire extinguishers, door, pipes, boards
  K.S.labelsIn.add(PLANE, M(0, 4.6, 49.99, 0, Math.PI, 0, 14, 1.4, 1), C('#ffffff'), null, K.wallLedger);
  K.S.labelsIn.add(PLANE, M(-19.98, 4.0, 42, 0, Math.PI / 2, 0, 1.6, 1.0, 1), C('#ffffff'), null, K.accidentBoard);
  K.S.labelsIn.add(PLANE, M(-19.98, 2.0, 46, 0, Math.PI / 2, 0, .5, .7, 1), C('#ffffff'), null, K.earSign);
  K.S.labelsIn.add(PLANE, M(19.98, 2.0, 38.5, 0, -Math.PI / 2, 0, .5, .5, 1), C('#ffffff'), null, K.noSmoke);
  // door to the entrance hall + lit EXIT sign
  S.satinIn.box(-19.98, 1.15, 34.6, .1, 2.3, 1.9, C('#59626b'), .02); S.plainIn.box(-19.92, 1.6, 34.6, .02, .5, .4, C('#1a2026'), .01);
  K.S.labelsIn.add(PLANE, M(-19.93, 2.62, 34.6, 0, Math.PI / 2, 0, .6, .22, 1), C('#ffffff'), E('#3cff7a', .9, CH.CONST), K.exitSign);
  for (const [x, z, yaw] of [[19.85, 41.5, -Math.PI / 2], [19.85, 44.2, -Math.PI / 2], [19.85, 46.9, -Math.PI / 2]]) { S.satinIn.box(x, 1.1, z, .4, 2.2, 1.0, C('#c8ccd0'), .03); S.plainIn.box(x - .21, 1.1, z, .01, 2.0, .015, C('#7a7e84'), 0); S.plainIn.box(x - .21, 1.7, z + .3, .01, .12, .2, C('#f2c230'), .003); }
  for (let k = 0; k < 4; k++) S.satinIn.box(19.9, 3.5 + k * .12, 44.2, .08, .06, 3.6, C('#3a3d42'), .01);
  for (const [x, z] of [[-19.7, 39.2], [19.7, 36.0], [-8.5, 49.75]]) { S.plainIn.add(cyl(.09, .5, 12, .02), M(x, .65, z), C('#c8302a')); S.plainIn.add(cyl(.03, .08, 8), M(x, .95, z), black); S.plainIn.box(x, 1.3, z, .3, .3, .02, C('#c8302a'), .005); }
  for (let k = 0; k < 3; k++) S.steelIn.add(cyl(.06, 39.5, 10), M(0, 3.2 + k * .2, 49.9, 0, 0, Math.PI / 2), C(['#3f7fbf', '#c8302a', '#7a8088'][k]));
  for (const [x, c] of [[-11.6, '#1b95d2'], [-10.9, '#d2287a'], [-10.2, '#efc12c'], [-9.5, '#2a2a2e']]) { S.satinIn.add(cyl(.29, .88, 18, .02), M(x, .44, 49.3), C('#5a5e66')); S.plainIn.add(cyl(.27, .02, 18), M(x, .89, 49.3), C(c)); S.satinIn.add(cyl(.3, .03, 18), M(x, .25, 49.3), C('#4a4e55')); S.satinIn.add(cyl(.3, .03, 18), M(x, .65, 49.3), C('#4a4e55')); }
  const clock = K.clock(V(0, 2.5, 49.98), Math.PI, .45);
  // ── FLOOR: yellow walkway lines, hatched danger zones
  const line = (x0, z0, x1, z1, w = .1, col = '#e8b830') => { const dx = x1 - x0, dz = z1 - z0; S.plainIn.add(bbox(Math.hypot(dx, dz), .004, w, 0), M((x0 + x1) / 2, .003, (z0 + z1) / 2, 0, -Math.atan2(dz, dx), 0), C(col)); };
  line(-19.5, 35.4, -7.6, 35.4); line(-5.4, 35.4, 19.5, 35.4); line(-19.5, 38.0, -14.8, 38.0); line(-2.6, 38.0, 19.5, 38.0); line(-2.6, 45.0, 19.5, 45.0); line(-19.5, 48.4, 19.5, 48.4);
  for (let k = 0; k < 9; k++) line(-7.6 + k * .45, 41.8, -7.2 + k * .45, 42.4, .12, k % 2 ? '#1d1d20' : '#e8b830');
  for (let x = -2; x < 13; x += 1.2) { line(x, 36.6, x + .35, 36.6, .3, '#5f8f5a'); }
  // ── SMALL THINGS: sagging cables, hoses, gauges, tool trolley, bins, rack of rubber blankets, sprinklers, valves, drains
  const sag = (a, b, d, col, r = .025, n = 10) => { let p = a; for (let i = 1; i <= n; i++) { const k = i / n, q = V().lerpVectors(a, b, k); q.y -= Math.sin(Math.PI * k) * d; S.plainIn.rod(p, q, r, col, 6); p = q; } };
  TW.forEach((xc, ti) => {
    for (const s of [-1, 1]) sag(V(xc + s * HF, 4.85, ZC + 1.3), V(xc + s * (HF + .6), 5.85, 43.2), .35, C('#1f2023'), .03);
    sag(V(xc - HF - .55, 1.55, ZC - 1.75), V(xc - HF, 2.6, ZC - 1.45), .25, C('#26272a'), .02, 6);
    for (let k = 0; k < 3; k++) { const y = 1.4 + k * 1.1, x = xc - HF - .13; S.satinIn.add(cyl(.07, .05, 14), M(x, y, ZC - 1.0, 0, 0, Math.PI / 2), C('#3a3d42')); S.plainIn.add(cyl(.058, .006, 14), M(x - .028, y, ZC - 1.0, 0, 0, Math.PI / 2), C('#f4f2ec')); S.plainIn.box(x - .032, y + .02, ZC - 1.0, .004, .05, .008, C('#c8302a'), 0, null, 0, .6); }
    sag(V(xc, .05, 49.0), V(xc + .8, 0.4, ZC + 1.3), .0, C(INKS[ti + 1] || '#2a2a2e'), .03, 3);
  });
  for (const [x0, x1] of [[-11.6, -1.0], [-10.9, 5.0], [-10.2, 11.0]]) { S.plainIn.rod(V(x0, .9, 49.3), V(x0, .06, 49.1), .025, C('#2a2a2e'), 6); S.plainIn.rod(V(x0, .06, 49.1), V(x1, .06, 49.1), .025, C('#2a2a2e'), 6); S.plainIn.rod(V(x1, .06, 49.1), V(x1, .06, 43.3), .025, C('#2a2a2e'), 6); }
  { const x = -9.6, z = 35.0, cartC = C('#b8322a'); S.satinIn.box(x, .55, z, .9, .7, .5, cartC, .03); for (let k = 0; k < 3; k++) S.plainIn.box(x, .35 + k * .2, z - .255, .8, .015, .01, C('#7e1f1a'), 0); S.satinIn.box(x, .93, z, .94, .05, .54, C('#3a3d42'), .02);
    for (let k = 0; k < 4; k++) S.satinIn.add(cyl(.05, .04, 10), M(x - .38 + (k % 2) * .76, .05, z - .2 + Math.floor(k / 2) * .4, 0, 0, Math.PI / 2), black);
    S.steelIn.box(x - .2, .98, z, .3, .03, .04, steel, .01, null, .3); S.steelIn.box(x + .15, .975, z + .05, .22, .02, .03, steel, .005, null, -.5); S.plainIn.box(x + .3, 1.0, z - .1, .14, .07, .1, C('#efc12c'), .01); }
  for (const [x, z] of [[-13.0, 35.2], [16.2, 35.4], [-2.4, 48.6]]) { S.satinIn.add(revolve([[0, 0], [.26, 0], [.29, .82], [.3, .86], [0, .86]], 16), M(x, 0, z), C('#4a6a5a')); S.plainIn.add(cyl(.27, .02, 16), M(x, .85, z), C('#1f2124')); }
  for (let k = 0; k < 5; k++) S.plainIn.add(cyl(.11, 2.8, 16, .01), M(-17.6, .25 + k * .24, 47.2, 0, 0, Math.PI / 2), C(k % 2 ? '#2d3540' : '#38424e'));
  S.satinIn.box(-19.1, .7, 47.2, .1, 1.4, .5, frameD, .02); S.satinIn.box(-16.1, .7, 47.2, .1, 1.4, .5, frameD, .02);
  for (let x = -19.5; x < 19.6; x += 3.0) { S.plainIn.add(cyl(.02, .08, 8), M(x, 6.62, 39.5), C('#c8302a')); S.plainIn.add(cyl(.035, .02, 8), M(x, 6.57, 39.5), C('#d9dcdf')); }
  S.plainIn.add(cyl(.025, 39.5, 8), M(0, 6.66, 39.5, 0, 0, Math.PI / 2), C('#b8322a'));
  for (const z of [37.5, 44.0]) { S.steelIn.add(cyl(.05, 6.6, 10), M(-19.75, 3.3, z), C('#3f7fbf')); S.satinIn.add(cyl(.09, .1, 12, .01), M(-19.75, 1.4, z), C('#c8302a')); S.satinIn.box(-19.62, 1.4, z, .16, .03, .03, C('#c8302a'), .005); }
  for (const [x, z] of [[-3.5, 34.4], [9.0, 38.6], [-14.0, 46.0]]) { S.plainIn.box(x, .004, z, .5, .008, .5, C('#3a3c40'), 0); for (let k = 0; k < 5; k++) S.plainIn.box(x - .2 + k * .1, .009, z, .03, .004, .44, C('#55585e'), 0); }
  for (let k = 0; k < 7; k++) S.plainIn.box(19.88, 5.0 - k * .55, 40.6, .03, .02, .02, C('#26272a'), 0);
  for (let z = 33.6; z < 49.6; z += 2.2) S.satinIn.box(19.86, 2.9, z, .06, .04, 1.9, C('#6a6f76'), .005);
  // ── animation
  const insts = {};
  for (const t of Object.keys(GEO)) { const list = rolls.filter(r => r.type === t); if (!list.length) continue; const im = new THREE.InstancedMesh(GEO[t], MAT[t], list.length); list.forEach((r, i) => im.setColorAt(i, r.col)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; K.add(im); insts[t] = { im, list }; }
  const _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _b = new THREE.Matrix4(), _q = new THREE.Quaternion(), ONE = V(1, 1, 1), _bx = new THREE.Matrix4().makeRotationZ(-Math.PI / 2), _bz = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  K.anim.push(t => {
    for (const k in insts) { const { im, list } = insts[k]; list.forEach((r, i) => { if (r.axis === 'x') _r.makeRotationX(r.w * t).multiply(_bx); else _r.makeRotationZ(r.w * t).multiply(_bz); _m.makeTranslation(r.p.x, r.p.y, r.p.z).multiply(_r); im.setMatrixAt(i, _m); }); im.instanceMatrix.needsUpdate = true; }
    for (const r of reels) r.g.rotation.x = r.w * t;
    wheel.rotation.x = -t * 3.1;
    K.webTex.offset.y = -VW * t / PG;
    copyMat.map = K.state.edition === 2 ? tex2 : tex1;
    for (let i = 0; i < nCopy; i++) {
      const q = at(i * .09 + t * 1.0), yaw = Math.atan2(-q.d.x, -q.d.z);
      _q.setFromEuler(new THREE.Euler(-.05, yaw, 0, 'YXZ')); _m.compose(V(q.p.x, by + .008, q.p.z), _q, ONE); bodies.setMatrixAt(i, _m);
      _m.compose(V(q.p.x, by + .0155, q.p.z), _q, ONE); copies.setMatrixAt(i, _m);
    }
    copies.instanceMatrix.needsUpdate = bodies.instanceMatrix.needsUpdate = true;
    placePage(page1, K.state.headline, rest1, 0); placePage(page2, K.state.second, rest2, .05);
    deskLight.intensity = .18 + .22 * K.ctx.U.lamps.value;
    clock(t);
  });
  const page = (rest, wob = 0) => ({ pos: rest.clone(), normal: n.clone(), up: up.clone(), w: .40, h: .60 });
  return {
    pages: { front1: page(rest1), front2: page(rest2) },
    spots: {
      journalist: { pos: L.P.journalist.clone(), yaw: Math.atan2(HO.x - L.P.journalist.x, HO.z - L.P.journalist.z) },
      pressman1: { pos: V(13.6, 0, 36.05), yaw: 0 },
      pressman2: { pos: V(6.2, cy0, 39.75), yaw: 0 },
      pressman3: { pos: V(-4.6, 0, 37.2), yaw: Math.PI * .85 },
    },
  };
}
