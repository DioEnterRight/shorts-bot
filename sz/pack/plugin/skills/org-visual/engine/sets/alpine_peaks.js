// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/alpine_peaks.js: DISTANT PEAKS on the south and east horizons. Without them the distant portal ring showed as large smooth white walls
// (in the old line and late east views at x 870–1130 m, in the second mountain view to the south at z 590–940 m). Here: six terraced peaks in the second mountain style (alpine_peak2: alpine_massif beds at scale S,
// snowy benches, vertical risers with fissures, darker stone, crowns of spires), coarser LOD (4–9 m grid, simple riser profile), aerial perspective in vertex colour.
// The portal ring is lowered in the south–east sector (azimuth −42°…172° from the valley centre) beyond radius r0 (east 830 m past Big Hill, south 500 m past the near mesh) and in the northeast corner
// beyond Big Hill (x > 460, z < −200, azimuth > −48°: the cone in the late east view, replaced by peak E0) to forested foothills,
// so the smooth walls do not stick out between the peaks; the north (hook) stays byte-for-byte identical, and the near mesh, Big Hill, tracks and forest are unchanged.
//   const PK = await build(ctx, { W, mats, fill, sink = true })   (after alpine_valley build; W = portal world, mats default W.mats) → { group, peaks, heightAt(x, z), sinkW, stats, cams }
//   cams = VIEWS by name (drone, eastHigh, southPeaks, southHigh, eastLine, eastDay) lit with alpine_valley setLight; far views need ctx.setRange(.3, 6000). Fixed placement (portal world).
// Units: metres, +X east, +Z south, Y up. Deterministic.
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { strata, terrace, rockMat, spireGeo, axisV, PAL } from './alpine_peak2.js';
const { fbm, sst, memo } = M;
const PI = Math.PI, TAU = PI * 2, D2R = PI / 180;
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const VC = [15, 70];                                    // valley centre (portal VC): azimuth 0° = +X (east), 90° = +Z (south)

// peaks: [name, x, z, summit height, seed, spires]; zones = one mesh per horizon
export const ZONES = [
  { name: 'east', x0: 420, x1: 1560, z0: -760, z1: 470, S: 3.3, peaks: [['E0', 730, -445, 300, 3.3, 5], ['E1', 1060, -40, 280, 1.7, 6], ['E2', 1125, 175, 290, 4.1, 0], ['E3', 1190, -300, 400, 6.3, 7]] },
  { name: 'south', x0: -760, x1: 400, z0: 420, z1: 1330, S: 3.0, peaks: [['S1', -150, 820, 280, 2.9, 5], ['S2', -425, 700, 300, 5.3, 6], ['S3', 70, 1010, 320, 7.7, 0]] },
];
const angN = (th, f, s, o = 3) => fbm(Math.cos(th) * f + s, Math.sin(th) * f + s * 1.37, o);
// peak mound in normalised units (summit 100, foot ~90 from the centre), u, v = (x − cx) / s
function peakM(u, v, sd) {
  const r = Math.hypot(u, v), th = Math.atan2(v, u);
  const S = 1.26 + .1 * Math.cos(th + sd) + .14 * (angN(th, 1.6, 31.3 + sd) - .5);
  const Rt = 8 + 5 * angN(th, 1.3, 24.1 + sd), tw = r * .007;
  const b1 = (angN(th + tw, 1.9, 22.7 + sd, 3) - .5) * 2, b2 = 1 - 2 * Math.abs((angN(th - tw * .7, 4.6, 28.9 + sd, 2) - .5) * 2);
  const re = r * (1 - .28 * b1 - .16 * b2);
  let h = 100 - S * Math.max(0, re - Rt) + 7 * Math.max(0, 1 - (r / (Rt + 4)) ** 2) - .9 * Math.max(0, r - 70);
  for (let i = 0; i < 5; i++) { const ga = sd * 2.3 + i * 1.257 + .4 * Math.sin(sd * 3 + i), gw = 4.5 + (i % 2), gd = 9 + 2 * ((i * 7 + Math.round(sd * 10)) % 3), r0 = 24 + 4 * (i % 3);
    let d = th - ga; d = Math.atan2(Math.sin(d), Math.cos(d)); h -= gd * Math.exp(-(((d * r) / gw) ** 2)) * sst(r0, r0 + 16, r); }
  return h + 6 * (fbm(u * .021 + 13.1 + sd * 5, v * .021 + 17.7 - sd * 3, 4) - .5) * 2 + 2.2 * (fbm(u * .06 + 11.3 + sd, v * .06 + 14.4, 3) - .5) * 2;
}
// benches (alpine_massif.bench at scale 100): 6 benches, walls 4.4 × slope
const NBN = 6, WALLC = 4.4, BSL = .05, MT = 100, FTOP = 98, WTOT = (MT - FTOP / WALLC) / (1 - BSL / WALLC), WALLM = (MT - WTOT) / (NBN + 1);
function benchN(m, u, v, th) {
  const raw = []; let sr = 0; for (let i = 0; i < NBN; i++) { const q = .22 + 1.25 * sst(.32, .68, fbm(u * .0085 + i * 5.3 + 40, v * .0085 + i * 2.9 + 40, 3)); raw.push(q); sr += q; }
  const sh = 6 * (angN(th, 1.3, 13.3, 2) - .5) * 2 / WALLC, mm = m + sh;
  let f = 0, pm = 0;
  for (let i = 0; i <= NBN; i++) {
    if (i === NBN) { const d = mm - pm, k = WALLM * .5; return f + WALLC * Math.min(d, k) + 1.1 * Math.max(0, d - k) - WALLC * sh; }
    if (mm <= pm + WALLM) return f + WALLC * (mm - pm) - WALLC * sh;
    f += WALLC * WALLM; pm += WALLM; const w = raw[i] / sr * WTOT;
    if (mm <= pm + w) return f + BSL * (mm - pm) - WALLC * sh;
    f += BSL * w; pm += w;
  }
}
const peakF = (P, x, z) => { const s = P[3] / 100, u = (x - P[1]) / s, v = (z - P[2]) / s; if (u * u + v * v > 150 * 150) return -50; return s * benchN(peakM(u, v, P[4]), u + P[4] * 37, v - P[4] * 11, Math.atan2(v, u)); };
const zoneF = (Z, x, z) => { let f = -50; for (const P of Z.peaks) f = Math.max(f, peakF(P, x, z)); return f; };

// sector of the portal ring that is lowered (north stays): weight 0–1 by azimuth and radius from VC
export const sinkW = (x, z) => { const dx = x - VC[0], dz = z - VC[1], az = Math.atan2(dz, dx) / D2R, r = Math.hypot(dx, dz);
  const wa = sst(-50, -40, az) * (1 - sst(164, 174, az)), r0 = 500 + 330 * (1 - sst(25, 65, az));
  const wNE = sst(-185, -235, z) * sst(440, 490, x) * sst(-52, -44, az);                                // northeast cone above Big Hill (late east view), clear of the forest and track (z < −185)
  return Math.max(wa * sst(r0, r0 + 140, r), wNE); };
export const foothill = (x, z) => { const r = Math.hypot(x - VC[0], z - VC[1]); return 16 + 46 * fbm(x * .0042 + 2.7, z * .0042 + 8.1, 3) + 14 * sst(1200, 3000, r); };

// named cameras (world coordinates [x, y, z, tx, ty, tz, fov]) with the valley light (alpine_valley setLight) and shadow window; range = camera near / far
export const VIEWS = [
  { name: 'drone', light: 'day', u: .6, sh: 'valley', c: [-560, 285, 150, 150, 0, 30, 50], range: [.5, 6000] },
  { name: 'eastHigh', light: 'day', u: .6, sh: 'hill', c: [200, 70, 60, 1100, 190, -80, 40], range: [.5, 6000] },
  { name: 'southPeaks', light: 'moon', sh: 'mtn2', c: [8.2, 12.7, -7, -34.01, 11.68, 107.58, 54], range: [.3, 6000], moon: [.8, .07] },
  { name: 'southHigh', light: 'dawn', u: .55, sh: 'mtn2', c: [120, 150, 100, -150, 140, 800, 45], range: [.5, 6000] },
  { name: 'eastLine', light: 'moon', sh: 'hill', c: [33, 10, 31.5, 160, 10, 16, 34], range: [.3, 6000], moon: [.25, .08] },
  { name: 'eastDay', light: 'day', u: .5, sh: 'valley', c: [-64.8, 13.5, 30.09, 57.5, 7, 9.25, 57], range: [.3, 6000] },
];
export async function build(ctx, o = {}) {
  const T0 = performance.now(), g = new THREE.Group(); g.name = 'alpine_peaks'; ctx.scene.add(g);
  const mats = o.mats || o.W?.mats, W = o.W, stats = { zones: {} };
  const HAZE = lin('#aebfd8'), FO = PAL.FOREST, SN = PAL.SNOW;
  const mat = rockMat({ fill: o.fill || null, key: 'alpine_peaks', env: 1.0, normal: .35 });
  const peaks = [], fields = [];
  for (const Z of ZONES) {
    const ST = strata(Z.S, { ox: Z.x0 * .37, oz: Z.z0 * .21 }), S = Z.S;
    const rockCol = (k, x, z) => { const t = ST.tone[k], ci = Math.floor(t * PAL.ROCKD.length) % PAL.ROCKD.length; let c = mulc(PAL.ROCKD[ci], .86); if (ST.warm[k]) c = mixc(c, mulc(PAL.WARM, .8), .35);
      return mulc(c, (.9 + .2 * ((t * 7.31) % 1)) * (.86 + .26 * fbm(x * .02 + k * 1.3, z * .02 - k * .7, 3))); };
    const snowCol = (x, z) => { const f = zoneF(Z, x, z), fo = sst(.52, .64, fbm(x * .006 + 4.1, z * .006 + 1.3, 3)) * (1 - sst(70, 150, f)) * .8;   // forest on the lower benches
      return mixc(mulc(SN, .95 + .05 * (fbm(x * .03 + 1.1, z * .03 + 2.2, 2) - .5) * 2), mulc(FO, 1.1), fo); };
    const tint = (x, z, c) => { const r = Math.hypot(x - VC[0], z - VC[1]); return mixc(c, HAZE, .16 + .16 * sst(700, 1700, r)); };
    const field = (x, z) => [zoneF(Z, x, z), 0];
    const fine = Z.peaks.map(P => [P[1] - P[3] * .95, P[1] + P[3] * .95, 6]), fineZ = Z.peaks.map(P => [P[2] - P[3] * .95, P[2] + P[3] * .95, 6]);
    const xs = axisV(Z.x0, Z.x1, fine, 12), zs = axisV(Z.z0, Z.z1, fineZ, 12);
    const TR = terrace({ xs, zs, field, ST, rockCol, cen: [(Z.x0 + Z.x1) / 2, (Z.z0 + Z.z1) / 2], lodHi: () => false, uvK: 1.6 / S, snowCol, tint });
    const m = new THREE.Mesh(TR.geo(), mat); m.name = 'alpine_peaks.' + Z.name; m.castShadow = false; m.receiveShadow = false; g.add(m);
    fields.push({ Z, TR });
    // crowns of spires on the higher peaks
    const gs = [];
    for (const P of Z.peaks) { const [nm, cx, cz, H, sd, nSp] = P, s = H / 100; let bx = cx, bz = cz, bf = -1e9;
      for (let a = 0; a < 24; a++) for (const rr of [0, 6, 12, 18]) { const x = cx + Math.cos(a / 24 * TAU) * rr * s, z = cz + Math.sin(a / 24 * TAU) * rr * s, f = zoneF(Z, x, z); if (f > bf) { bf = f; bx = x; bz = z; } }
      const top = TR.rockAt(bx, bz); peaks.push({ name: nm, x: bx, z: bz, y: top, zone: Z.name });
      for (let i = 0; i < nSp; i++) { const a = sd * 5 + i * 2.39, rr = i ? (5 + (i * 3.7) % 9) * s : 0, x = bx + Math.cos(a) * rr, z = bz + Math.sin(a) * rr, h0 = TR.rockAt(x, z);
        if (h0 < -1e8) continue; const Hs = (i ? 8 + (i * 5.3) % 7 : 15) * s * .62, R0 = (i ? 3 + (i * 1.7) % 2.5 : 6) * s * .55;
        gs.push(spireGeo(x, z, h0 - 4 * s, Hs + 4 * s, R0, 7400 + Math.round(sd * 100) + i * 13, s).geo); } }
    if (gs.length) { const sm = new THREE.Mesh(M.G.merge(gs), mat); sm.name = 'alpine_peaks.spires.' + Z.name; sm.castShadow = false; sm.receiveShadow = false; g.add(sm); }
    stats.zones[Z.name] = { grid: TR.stats.grid, tris: TR.stats.tris, ms: TR.stats.ms, spires: gs.length };
  }
  // ── portal ring: south–east sector beyond r0 lowered to forested foothills (north, near mesh and Big Hill unchanged) ──
  let sunk = 0;
  if (o.sink !== false && W && mats?.far) {
    const far = W.group.children.find(c => c.isMesh && c.material === mats.far);
    if (far) { const ge = far.geometry, pos = ge.attributes.position, col = ge.attributes.color, n = pos.count, NA = 512, touched = new Uint8Array(n);
      for (let k = 0; k < n; k++) { const x = pos.getX(k), z = pos.getZ(k), w = sinkW(x, z); if (w <= 0) continue; const y = pos.getY(k); if (y < -100) continue;   // bottom skirt (−300) stays
        const fh = foothill(x, z), y2 = y + (Math.min(y, fh) - y) * w; if (Math.abs(y2 - y) < 1e-4) continue;
        pos.setY(k, y2); touched[k] = 1; sunk++;
        const nn = fbm(x * .06 + 2, z * .06 + 5, 3), forest = sst(.5, .62, fbm(x * .012 + 4, z * .012 + 1, 3)) * .85;
        const c = mixc(mixc(mulc(SN, .93 + nn * .1), mulc(FO, .9 + nn * .3), forest), [col.getX(k), col.getY(k), col.getZ(k)], 1 - w);
        col.setXYZ(k, c[0], c[1], c[2]); }
      if (sunk) { const tmp = ge.clone(); tmp.computeVertexNormals(); const nr = ge.attributes.normal, tn = tmp.attributes.normal;
        for (let k = 0; k < n; k++) { const i = k % NA, j = (k / NA) | 0; let t = touched[k];
          if (!t) for (let dj = -1; dj <= 1 && !t; dj++) for (let di = -1; di <= 1 && !t; di++) { const jj = j + dj; if (jj < 0 || jj * NA >= n) continue; t = touched[jj * NA + (i + di + NA) % NA]; }
          if (t) nr.setXYZ(k, tn.getX(k), tn.getY(k), tn.getZ(k)); }
        tmp.dispose(); pos.needsUpdate = col.needsUpdate = nr.needsUpdate = true; ge.computeBoundingSphere(); } }
  }
  stats.sunk = sunk; stats.peaks = peaks.map(p => p.name + '@' + [p.x, p.y, p.z].map(v => Math.round(v)).join(',')); stats.ms = Math.round(performance.now() - T0);
  const heightAt = (x, z) => { let y = -1e9; for (const { TR } of fields) y = Math.max(y, TR.rockAt(x, z)); return y; };
  console.log('alpine_peaks', JSON.stringify(stats));
  return { group: g, peaks, heightAt, sinkW, stats, cams: Object.fromEntries(VIEWS.map(v => [v.name, v.c])) };
}
export async function demo(ctx) { return (await import('./alpine_peaks_demo.js')).demo(ctx); }
