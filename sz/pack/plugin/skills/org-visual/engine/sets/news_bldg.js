// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news_bldg.js: the newspaper building (part of sets/news.js; local coordinates, see sets/news_kit.js: NEWS x −26…26, z 32…56, floors 0, 7, 11, 15, 19, roof 23).
// North facade: stone ground floor with tall windows into the press hall (the middle bay x −2.22…2.22 has a big pane for a camera fly-through: x −0.92…0.92,
// y 2…5), stone entablature with bronze letters, brick with stone pilasters above, dentil cornice, parapet; entrance (west bay) with a canopy, loading dock
// (east bay) with a roller door. Roof: the paper's name as a sign on a steel frame (ANCH.newsSign, reads from the north, glows × U.night), water tank,
// air conditioners with turning fans. Upper floors (11, 15, 19): shallow fake interiors behind real glass (floor, ceiling lights × U.night, back wall with
// cabinets, partitions). Also the floors, ceilings and walls of the press hall and the slab of the newsroom floor.
// buildNews(K) → (fills K.S soups, K.newsWins = window list used by the newsroom). BAYS = x of the facade piers, WIN_ROWS = window rows [y0, y1].
import * as THREE from 'three';
import { V, M, C, tone, mixc, bbox, cyl, revolve, PLANE, E, CH, Soup, TAU, hash } from './news_kit.js';
import { signTex, officeBackTex, blindsTex, ctex } from './news_tex.js';

export const BAYS = [-26, -20, -15.556, -11.111, -6.667, -2.222, 2.222, 6.667, 11.111, 15.556, 20, 26];
export const WIN_ROWS = [[7.9, 10.5], [11.8, 14.3], [15.8, 18.3], [19.8, 22.1]];

export function buildNews(K) {
  const { S, L, PAL } = K, N = L.NEWS, R = K.rng(777), zf = N.z0, zi = zf + .6;
  const stoneC = C(PAL.stoneNews), brickC = C(PAL.brick), bronze = C('#3b332c'), granite = C('#8c8780'), trimC = mixc(PAL.stoneNews, '#ffffff', .12);
  // box in facade coordinates: w = distance in front of the facade face (into the street, −Z)
  const fb = (soup, xa, xb, ya, yb, wa, wb, col, b = .02, e = null) => soup.box((xa + xb) / 2, (ya + yb) / 2, zf - (wa + wb) / 2, xb - xa, yb - ya, Math.abs(wb - wa), col, b, e);
  const glassC = C(PAL.glass);

  // ── GROUND FLOOR ────────────────────────────────────────────────────────────────
  fb(S.stone, -26, 26, 0, .9, -.6, .12, granite, .03);                                  // plinth
  for (let i = 1; i <= 10; i++) fb(S.stone, BAYS[i] - .45, BAYS[i] + .45, .9, 6.0, -.6, .08, stoneC, .03);   // piers
  fb(S.stone, -26, -25, .9, 6.0, -.6, .1, stoneC, .03); fb(S.stone, 25, 26, .9, 6.0, -.6, .1, stoneC, .03);
  // press hall windows (9 bays): sill, frame, mullions (middle bay: one wide middle pane), glass
  for (let i = 1; i <= 9; i++) {
    const a = BAYS[i] + .45, b = BAYS[i + 1] - .45, cx = (BAYS[i] + BAYS[i + 1]) / 2, y0 = .9, y1 = 6.0;
    fb(S.stone, a - .02, b + .02, .82, .92, -.6, .1, trimC, .02);
    K.S.glass.box(cx, (y0 + y1) / 2, zf + .35, b - a, y1 - y0, .02, glassC, 0);
    fb(S.plain, a, b, y0, y0 + .1, -.42, -.3, bronze, .01); fb(S.plain, a, b, y1 - .1, y1, -.42, -.3, bronze, .01);
    fb(S.plain, a, a + .1, y0, y1, -.42, -.3, bronze, .01); fb(S.plain, b - .1, b, y0, y1, -.42, -.3, bronze, .01);
    for (const dx of [-.92, .92]) fb(S.plain, cx + dx - .045, cx + dx + .045, y0, y1, -.42, -.32, bronze, .01);
    for (const y of [2.0, 5.0]) fb(S.plain, a, b, y - .045, y + .045, -.42, -.32, bronze, .01);
    for (const dx of [-.92, .92]) for (const y of [2.0, 5.0]) fb(S.plain, cx + dx - .06, cx + dx + .06, y - .06, y + .06, -.43, -.31, C('#5a4c3c'), .01);   // rosettes at the joints
  }
  // entablature above the ground floor with bronze letters, cornice
  fb(S.stone, -26, 26, 6.0, 7.6, -.6, .12, stoneC, .03);
  fb(S.stone, -26, 26, 7.45, 7.75, -.6, .32, trimC, .04); fb(S.stone, -26, 26, 7.3, 7.45, -.6, .22, trimC, .03);
  for (let x = -25.8; x < 25.8; x += .5) fb(S.stone, x, x + .2, 7.18, 7.3, .1, .2, trimC, .01);
  // ENTRANCE (west bay x −26…−20): stone portal, glass double door, transom light, canopy
  fb(S.stone, -25, -20.45, .9, 6.0, -.6, .08, stoneC, .03);
  {
    const a = -23.95, b = -22.05;
    fb(S.stone, -24.7, -21.3, 0, 5.0, -.62, .25, trimC, .04); fb(S.stone, -24.95, -21.05, 4.8, 5.25, -.62, .5, trimC, .05);
    K.S.glass.box(-23, 1.6, zf + .3, b - a, 3.1, .02, glassC, 0); K.S.glass.box(-23, 3.95, zf + .3, b - a, 1.15, .02, glassC, 0);
    fb(S.plain, a, b, 3.12, 3.28, -.4, -.24, bronze, .01); fb(S.plain, -23.03, -22.97, 0, 3.12, -.4, -.24, bronze, .01);
    for (const x of [a, b - .08]) fb(S.plain, x, x + .08, 0, 4.6, -.4, -.24, bronze, .01);
    fb(S.plain, a, b, 4.52, 4.6, -.4, -.24, bronze, .01);
    for (const x of [-23.45, -22.55]) fb(S.steel, x - .015, x + .015, 1.0, 1.9, -.2, -.17, C('#c9a85a'), .005);     // brass handles
    fb(S.stone, -24.2, -21.8, 0, .15, .25, .7, granite, .02);                                                      // step
    K.S.labels.add(PLANE, M(-23, 3.95, zf + .27, 0, Math.PI, 0, 1.7, .5, 1), C('#ffffff'), null, K.goldLetters);
    // canopy
    fb(S.plain, -25.2, -20.8, 3.62, 3.92, .02, 2.4, bronze, .05);
    fb(S.plain, -25.1, -20.9, 3.55, 3.62, .1, 2.3, C('#efe6cf'), .01, E('#ffe1a8', 2.4, CH.NIGHT));
    for (const x of [-24.9, -21.1]) S.steel.rod(V(x, 3.92, zf - 2.25), V(x, 5.35, zf - .05), .025, bronze, 6);
    K.S.labels.add(PLANE, M(-23, 3.77, zf - 2.41, 0, Math.PI, 0, 4.1, .26, 1), C('#ffffff'), E('#ffffff', .6, CH.NIGHT), K.canopySign);
  }
  // LOADING DOCK (east bay x 20…26): ribbed roller door, frame, bollards, lamp, sign
  fb(S.stone, 20.45, 25, .9, 6.0, -.6, .08, stoneC, .03);
  {
    const a = 21.0, b = 25.0, top = 4.4;
    fb(S.stone, 20.45, 21.0, 0, top, -.6, .08, stoneC, .03); fb(S.stone, 25.0, 25.55, 0, top, -.6, .08, stoneC, .03);
    fb(S.plain, a, b, 0, top, -.3, -.22, C('#9aa0a5'), 0);
    for (let y = .1; y < top; y += .12) fb(S.satin, a, b, y, y + .05, -.24, -.2, C('#b4b9bd'), .01);
    fb(S.satin, a - .12, a, 0, top + .1, -.6, -.05, C('#3c4046'), .01); fb(S.satin, b, b + .12, 0, top + .1, -.6, -.05, C('#3c4046'), .01);
    fb(S.satin, a - .12, b + .12, top, top + .55, -.62, .05, C('#3c4046'), .03);
    for (const x of [20.7, 25.3]) { S.satin.add(cyl(.11, 1.0, 12, .03), M(x, .5, zf - .55), C(K.PAL.amber)); for (let k = 0; k < 3; k++) S.plain.add(cyl(.113, .08, 12), M(x, .25 + k * .28, zf - .55), C('#1d1d20')); }
    K.S.labels.add(PLANE, M(23, 5.15, zf - .13, 0, Math.PI, 0, 3.2, .42, 1), C('#ffffff'), null, K.dockSign);
    fb(S.satin, 22.8, 23.2, 4.95, 5.0, .05, .5, C('#2c2e31'), .01); fb(S.plain, 22.85, 23.15, 4.9, 4.95, .2, .48, C('#fdf6e3'), .005, E('#ffe7b8', 5, CH.NIGHT));
  }

  // ── UPPER FLOORS (north facade) ────────────────────────────────────────────
  for (let i = 1; i <= 10; i++) fb(S.stone, BAYS[i] - .4, BAYS[i] + .4, 7.75, 22.4, -.6, .1, stoneC, .03);   // pilasters
  fb(S.stone, -26, -25, 7.75, 22.4, -.6, .14, stoneC, .03); fb(S.stone, 25, 26, 7.75, 22.4, -.6, .14, stoneC, .03);
  for (let y = 8.4; y < 22.3; y += 1.2) for (const x of [-26, 25]) fb(S.stone, x - .04, x + 1.04, y, y + .55, -.6, .18, trimC, .03);   // corner quoins
  K.newsWins = [];
  for (let i = 0; i < 11; i++) {
    const end = i === 0 || i === 10, a = BAYS[i] + (i === 0 ? 1 : .4), b = BAYS[i + 1] - (i === 10 ? 1 : .4), cx = (a + b) / 2, ww = end ? 1.6 : 1.4, mull = end ? .6 : .5;
    const wins = [[cx - mull / 2 - ww, cx - mull / 2], [cx + mull / 2, cx + mull / 2 + ww]];
    let yPrev = 7.75;
    WIN_ROWS.forEach(([y0, y1], f) => {
      fb(S.brick, a, b, yPrev, y0, -.45, 0, brickC, .015);                             // sill / lintel band
      fb(S.brick, a, wins[0][0], y0, y1, -.45, 0, brickC, .015); fb(S.brick, wins[0][1], wins[1][0], y0, y1, -.45, 0, brickC, .015); fb(S.brick, wins[1][1], b, y0, y1, -.45, 0, brickC, .015);
      for (const [wa, wb] of wins) {
        const wc = (wa + wb) / 2;
        K.S.glass.box(wc, (y0 + y1) / 2, zf + .3, wb - wa, y1 - y0, .02, glassC, 0);
        fb(S.plain, wa, wb, y0, y0 + .08, -.36, -.26, bronze, .01); fb(S.plain, wa, wb, y1 - .08, y1, -.36, -.26, bronze, .01);
        fb(S.plain, wa, wa + .08, y0, y1, -.36, -.26, bronze, .01); fb(S.plain, wb - .08, wb, y0, y1, -.36, -.26, bronze, .01);
        fb(S.plain, wc - .035, wc + .035, y0, y1, -.34, -.28, bronze, .005); fb(S.plain, wa, wb, y1 - (y1 - y0) * .26 - .03, y1 - (y1 - y0) * .26 + .03, -.34, -.28, bronze, .005);
        fb(S.stone, wa - .1, wb + .1, y0 - .12, y0, -.45, .09, trimC, .025);           // sill board
        fb(S.stone, wa - .06, wb + .06, y1, y1 + .2, -.45, .05, trimC, .02);            // lintel
        fb(S.stone, wc - .14, wc + .14, y1 - .02, y1 + .3, -.45, .08, trimC, .02);       // keystone
        K.newsWins.push({ x0: wa, x1: wb, y0, y1, f });
      }
      yPrev = y1;
    });
    fb(S.brick, a, b, yPrev, 22.4, -.45, 0, brickC, .015);
    for (const y of [10.75, 14.75, 18.75]) fb(S.stone, a, b, y, y + .32, -.45, .07, trimC, .02);   // string course
  }
  // frieze, dentil cornice with brackets, parapet with a stone coping
  fb(S.stone, -26, 26, 22.4, 23.0, -.6, .14, stoneC, .03);
  for (let x = -25.7; x < 25.7; x += 1.48) fb(S.stone, x, x + .5, 22.55, 22.85, .14, .2, trimC, .01);
  fb(S.stone, -26.2, 26.2, 23.0, 23.32, -.6, .5, trimC, .04); fb(S.stone, -26.3, 26.3, 23.32, 23.62, -.6, .72, trimC, .05);
  for (let x = -25.9; x < 25.9; x += .36) fb(S.stone, x, x + .16, 22.86, 23.0, .1, .42, trimC, .01);
  for (let x = -25.5; x < 25.6; x += 2.22) fb(S.stone, x - .12, x + .12, 22.7, 23.3, .1, .62, trimC, .02);
  fb(S.brick, -26.2, 26.2, 23.62, 24.6, -.42, -.02, brickC, .02); fb(S.stone, -26.3, 26.3, 24.6, 24.78, -.46, .04, trimC, .02);

  // ── SIDE AND BACK FACADES (brick, stone corners, upper-floor windows only fake: opaque glass lit at night)
  for (const s of [-1, 1]) {
    S.brick.box(s * 25.8, 12.3, (N.z0 + N.z1) / 2 + .3, .4, 24.6, N.z1 - N.z0 - .6, brickC, .02);
    for (let z = 34.5; z < 55; z += 3.0) for (let f = 1; f < 4; f++) {
      const y0 = WIN_ROWS[f][0], y1 = WIN_ROWS[f][1], lit = hash(z + s * 9, f) < .55;
      S.winGlass.box(s * 26.0, (y0 + y1) / 2, z, .04, y1 - y0, 1.3, tone('#3e5262', R, .1), 0, lit ? E('#ffd59a', 1.1, CH.NIGHT) : null);
      S.stone.box(s * 26.05, y0 - .06, z, .16, .12, 1.5, trimC, .02); S.stone.box(s * 26.03, y1 + .1, z, .1, .2, 1.4, trimC, .02);
    }
    S.stone.box(s * 26.0, 23.3, (N.z0 + N.z1) / 2, .5, .6, N.z1 - N.z0, trimC, .04);
    S.brick.box(s * 25.8, 24.1, (N.z0 + N.z1) / 2 + .3, .4, 1.0, N.z1 - N.z0 - .6, brickC, .02);
  }
  S.brick.box(0, 12.3, N.z1 - .2, 51.2, 24.6, .4, brickC, .02);
  for (let x = -24; x < 25; x += 3.2) for (let f = 1; f < 4; f++) { const y0 = WIN_ROWS[f][0], y1 = WIN_ROWS[f][1]; S.winGlass.box(x, (y0 + y1) / 2, N.z1 + .02, 1.3, y1 - y0, .04, tone('#3e5262', R, .1), 0, hash(x, f + 4) < .5 ? E('#ffd59a', 1.1, CH.NIGHT) : null); }

  // ── CEILINGS, FLOORS, ROOF (the structure casts shadows into the interior)
  const IN = K.S;
  IN.floor.box(0, -.06, (zi + 50) / 2, 40, .12, 50 - zi, C('#b8b4ab'), 0);                           // press hall floor
  IN.plainIn.box(0, -.06, (50 + N.z1) / 2, 51.2, .12, N.z1 - 50, C('#9d9a94'), 0);
  IN.plainIn.box(-23, -.05, (zi + 50) / 2, 5.6, .1, 50 - zi, C('#d6d1c6'), 0); IN.plainIn.box(23, -.05, (zi + 50) / 2, 5.6, .1, 50 - zi, C('#9d9a94'), 0);
  IN.plainIn.box(0, 6.85, (zi + N.z1) / 2 - .2, 51.2, .3, N.z1 - zi - .4, C('#c9c5bc'), .01);       // slab above the hall (newsroom floor)
  for (const y of [10.875, 14.875, 18.875]) IN.plainIn.box(0, y, (zi + N.z1) / 2 - .2, 51.2, .25, N.z1 - zi - .4, C('#c9c5bc'), .01);
  S.plain.box(0, 22.85, (zi + N.z1) / 2 - .2, 51.2, .3, N.z1 - zi - .4, C('#5b5856'), .01);         // roof slab
  S.plain.box(0, 23.02, (zi + N.z1) / 2 - .2, 51.0, .04, N.z1 - zi - .6, C('#6a6662'), 0);           // roofing felt
  // press hall walls (west, east, south): plaster, darker plinth
  for (const s of [-1, 1]) { IN.plasterIn.box(s * 20.15, 3.35, (zi + 50) / 2, .3, 6.7, 50 - zi, C('#e4ddcd'), .01); IN.plasterIn.box(s * (20.15 - .16), .6, (zi + 50) / 2, .04, 1.2, 50 - zi, C('#7f8a7c'), .005); }
  IN.plasterIn.box(0, 3.35, 50.15, 40.6, 6.7, .3, C('#e4ddcd'), .01); IN.plasterIn.box(0, .6, 49.99, 40, 1.2, .04, C('#7f8a7c'), .005);

  // ── ROOF SIGN (steel frame, channel letters in 6 depth layers, bulbs along the outline glow at night)
  const sg = signTex(K.paper), sw = 15.0, sh = sw / sg.aspect, sy0 = 25.6, sc = L.P.newsSign, zValuesLocal = sc.z;
  {
    const faceT = ctex(sg.face), glowT = ctex(sg.glow), backT = ctex(sg.back);
    const face = new THREE.MeshStandardMaterial({ map: faceT, alphaTest: .5, roughness: .55, emissive: '#ffffff', emissiveMap: glowT, emissiveIntensity: 0 });
    const back = new THREE.MeshStandardMaterial({ map: backT, alphaTest: .5, roughness: .7 });
    const geo = new THREE.PlaneGeometry(sw, sh), g = new THREE.Group();
    const f = new THREE.Mesh(geo, face); f.position.set(sc.x, sy0 + sh / 2, zValuesLocal - .02); f.rotation.y = Math.PI; f.castShadow = true; g.add(f);
    for (let k = 1; k <= 6; k++) { const b = new THREE.Mesh(geo, back); b.position.set(sc.x, sy0 + sh / 2, zValuesLocal + k * .045); b.rotation.y = Math.PI; b.castShadow = k === 3; g.add(b); }
    const bb = new THREE.Mesh(geo, back); bb.position.set(sc.x, sy0 + sh / 2, zValuesLocal + .3); g.add(bb);   // back (dark from behind)
    K.add(g); K.signFace = face;
    K.anim.push(() => { const n = K.ctx.U.night.value; face.emissiveIntensity = 7.5 * n; });
    // frame: posts, bands, diagonals, catwalk with railing, floodlights
    const st = C('#2a2c30'), zb = zValuesLocal + .55;
    for (let x = -7.5; x <= 7.51; x += 1.5) { S.satin.box(x, (23 + sy0 + sh - .4) / 2, zb, .14, sy0 + sh - .4 - 23, .14, st, .02); S.satin.rod(V(x, 23, zb + 2.2), V(x, sy0 + sh * .6, zb), .05, st, 0); }
    for (const y of [sy0 - .1, sy0 + sh * .42, sy0 + sh - .5]) S.satin.box(0, y, zb, 15.4, .12, .12, st, .02);
    for (let x = -7.5; x < 7.4; x += 1.5) { S.satin.rod(V(x, sy0 - .1, zb), V(x + 1.5, sy0 + sh * .42, zb), .03, st, 0); S.satin.rod(V(x + 1.5, sy0 + sh * .42, zb), V(x, sy0 + sh - .5, zb), .03, st, 0); }
    S.satin.box(0, sy0 - .25, zValuesLocal - .05, 15.6, .06, 1.3, C('#3a3c40'), .01);
    S.satin.box(0, sy0 + .75, zValuesLocal - .65, 15.6, .05, .05, C(K.PAL.amber), .01); for (let x = -7.6; x <= 7.7; x += 1.9) S.satin.box(x, sy0 + .25, zValuesLocal - .65, .05, 1.0, .05, C(K.PAL.amber), .01);
    for (let x = -6.5; x <= 6.6; x += 3.25) { S.satin.rod(V(x, sy0 - .25, zValuesLocal - .4), V(x, sy0 - .05, zValuesLocal - 1.0), .025, st, 6); S.satin.box(x, sy0, zValuesLocal - 1.05, .3, .22, .3, st, .03, null, 0, -.6); S.plain.box(x, sy0 + .06, zValuesLocal - 1.16, .22, .02, .22, C('#fffbe8'), .005, E('#fff2d0', 6, CH.NIGHT), 0, -.6); }
    S.satin.box(0, 23.3, zValuesLocal + .9, 16, .14, 3.0, st, .02);
  }
  // ── ROOF: water tank, hatch, air conditioners with fans, vents
  {
    const tx = 15, tz = 48, base = 25.4, st = C('#2c2c2f');
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.satin.rod(V(tx + dx * 1.5, 23, tz + dz * 1.5), V(tx + dx * 1.35, base, tz + dz * 1.35), .08, st, 0);
    for (const y of [24.1]) for (const [a, b] of [[[-1, -1], [1, 1]], [[1, -1], [-1, 1]]]) S.satin.rod(V(tx + a[0] * 1.45, 23.1, tz + a[1] * 1.45), V(tx + b[0] * 1.4, y + 1.2, tz + b[1] * 1.4), .03, st, 0);
    S.satin.box(tx, base, tz, 3.6, .14, 3.6, st, .02);
    S.plain.add(cyl(1.75, 3.6, 24, .04), M(tx, base + 1.87, tz), C('#8b6a4c'));
    for (let k = 0; k < 5; k++) S.plain.add(cyl(1.77, .07, 24), M(tx, base + .3 + k * .78, tz), C('#3a3330'));
    S.plain.add(revolve([[0, 0], [1.85, 0], [.1, 1.05], [0, 1.1]], 24), M(tx, base + 3.67, tz), C('#5b4636'));
    S.satin.rod(V(tx + 1.8, 23, tz), V(tx + 1.8, base + 3.4, tz), .03, st, 0);
    S.brick.box(-18, 24.75, 50.5, 4.2, 3.5, 3.4, C(K.PAL.brick), .03); S.stone.box(-18, 26.55, 50.5, 4.5, .15, 3.7, trimC, .03); S.plain.box(-18, 24.2, 48.79, 1.0, 2.2, .04, C('#3a3f45'), .01);
    K.fans = [];
    for (const [x, z] of [[-6, 46], [-1, 46], [4, 46], [8, 52]]) {
      S.satin.box(x, 23.7, z, 2.2, 1.3, 1.6, C('#b9bdc1'), .05); S.plain.add(revolve([[.56, 0], [.66, 0], [.66, .1], [.56, .1]], 24), M(x, 24.35, z), C('#2a2c2f')); S.plain.add(cyl(.56, .01, 24), M(x, 24.36, z), C('#1c1d20'));
      for (let k = 0; k < 6; k++) S.satin.box(x, 23.5, z - .81, 2.0, .04, .02, C('#8f949a'), 0);
      K.fans.push(V(x, 24.41, z));
    }
    for (const [x, z] of [[-10, 52], [11, 40], [-14, 42]]) { S.satin.add(cyl(.18, 1.2, 12, .02), M(x, 23.6, z), C('#a8acb0')); S.satin.add(revolve([[0, 0], [.32, 0], [.05, .25], [0, .26]], 12), M(x, 24.25, z), C('#a8acb0')); }
    // fans of the air conditioners (they turn)
    const bladeG = (() => { const s = new Soup(); for (let k = 0; k < 4; k++) s.add(bbox(.5, .015, .16, .005), M(Math.cos(k / 4 * TAU) * .28, 0, Math.sin(k / 4 * TAU) * .28, 0, -k / 4 * TAU, .25), C('#3c3f44')); s.add(cyl(.08, .06, 12), M(), C('#5a5e66')); return s.mesh(K.mat.satin).geometry; })();
    const fans = new THREE.InstancedMesh(bladeG, K.mat.satin, K.fans.length); fans.castShadow = true; K.add(fans);
    const _m = new THREE.Matrix4(), _q = new THREE.Quaternion();
    K.anim.push(t => { K.fans.forEach((p, i) => { _m.compose(p, _q.setFromAxisAngle(V(0, 1, 0), t * (9 + i * 1.7)), V(1, 1, 1)); fans.setMatrixAt(i, _m); }); fans.instanceMatrix.needsUpdate = true; });
  }

  // ── FAKE UPPER FLOORS: floor, ceiling with lights, back wall (canvas, lit at night), partitions, a few pieces of furniture
  {
    const tex = ctex(officeBackTex(K.rng(55))); tex.wrapS = THREE.RepeatWrapping;
    const backM = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffd9a6', emissiveIntensity: 0, roughness: .85 });
    const zb = zi + 4.4, bk = new Soup();
    for (const yF of [11, 15, 19]) {
      IN.plainIn.box(0, yF + 3.38, (zi + zb) / 2, 51, .08, zb - zi, C('#ece8de'), 0);
      for (const z of [zi + 1.2, zi + 3.0]) for (let x = -24; x < 24; x += 3.4) IN.plainIn.box(x + 1.2, yF + 3.33, z, 1.2, .03, .3, C('#fbf7ea'), .005, E('#fff1d6', 2.2, CH.NIGHT));
      for (let i = 1; i <= 10; i += 2) IN.plasterIn.box(BAYS[i], yF + 1.7, (zi + zb) / 2, .12, 3.4, zb - zi, C('#e6e1d6'), .01);
      for (let x = -23; x < 24; x += 4.44) { const r = K.rng(Math.round(x * 10 + yF)); if (r() < .6) { IN.woodIn.box(x + r() * 1.5, yF + .37, zi + 1.0 + r() * 1.5, 1.4, .05, .7, C(K.PAL.oakLight), .01); IN.plainIn.box(x + r() * 1.5, yF + .5, zi + 2.4, .5, 1.0, .5, C('#3c3f45'), .05); } }
      const u0 = (yF % 7) * .13; bk.add(PLANE, M(0, yF + 1.7, zb, 0, Math.PI, 0, 51, 3.4, 1), C('#ffffff'), null, [u0, 0, u0 + 4, 1]);
    }
    const back = bk.mesh(backM); back.castShadow = false; K.add(back);
    K.anim.push(() => { backM.emissiveIntensity = .55 * K.ctx.U.night.value; });
    // blinds in some windows (light slats, lit through at night)
    const bt = ctex(blindsTex()); bt.wrapS = bt.wrapT = THREE.RepeatWrapping;
    const blindM = new THREE.MeshStandardMaterial({ map: bt, emissiveMap: bt, emissive: '#ffd9a6', emissiveIntensity: 0, roughness: .8, side: THREE.DoubleSide });
    const bs = new Soup();
    for (const w of K.newsWins) { if (w.f === 0) continue; const h = hash(w.x0 * 3.1, w.f * 7.7); if (h > .45) continue; const d = (w.y1 - w.y0 - .16) * (h < .2 ? 1 : .35 + h); bs.add(PLANE, M((w.x0 + w.x1) / 2, w.y1 - .08 - d / 2, zf + .36, 0, Math.PI, 0, w.x1 - w.x0 - .16, d, 1), C('#ffffff')); }
    const bm = bs.mesh(blindM); if (bm) { bm.castShadow = false; K.add(bm); }
    K.anim.push(() => { blindM.emissiveIntensity = .6 * K.ctx.U.night.value; });
  }
  // ── ENTRANCE HALL (behind the door): terrazzo, brass letters on the wall, reception desk, lamp
  IN.plainIn.box(-23, 3.35, 50.15, 5.6, 6.7, .3, C('#d9cfbd'), .01);
  IN.plasterIn.box(-25.6, 3.35, (zi + 50) / 2, .1, 6.7, 50 - zi, C('#e2d9c6'), .01);
  IN.woodIn.box(-23, .55, 38.0, 3.0, 1.1, .8, C(K.PAL.walnut), .03);
  IN.plainIn.box(-23, 1.12, 38.0, 3.1, .05, .9, C('#e9e3d6'), .01);
  IN.plainIn.box(-23, 6.55, 36, 1.2, .06, 1.2, C('#fbf7ea'), .01, E('#ffe7c4', 3, CH.LAMPS));
}
