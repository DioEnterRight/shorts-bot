// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/desert_cave_rock.js: terrain, the limestone massif of beds (STACKS) with the cave cut into it, the tunnel lining, stalactites, scree and boulders (helper of sets/desert_cave.js).
// Local set coordinates (see desert_cave_layout.js).
import * as THREE from 'three';
import * as L from './desert_cave_layout.js';
import { rng, fbm, clamp, lerp, sst } from '../core/util.js';
import { C, mul, mix3, blob, slab, spike, clipPoly, polyArea, resample, chaikin, insetPoly, orient, smoothNormals, caveU } from './desert_cave_kit.js';

const PAL = L.PAL, CV = L.CAVE;
const des = (c, k) => { const l = .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; return [c[0] + (l - c[0]) * k, c[1] + (l - c[1]) * k, c[2] + (l - c[2]) * k]; };   // the post raises saturation x 1.5: material colours slightly less saturated
const lime = des(C(PAL.limestone), .2), limeW = des(C(PAL.limestoneWarm), .2), limeS = des(C(PAL.limestoneShade), .15), jointC = C(PAL.limestoneJoint), caveWall = C(PAL.caveWall), sandC = des(C(PAL.sand), .15);

// ── terrain: one mesh with an uneven step (0.4 m up to 45 m from the centre, then growing to the horizon), colour in the vertices ──
export function buildTerrain(mat) {
  const ax = [], F = 45, st = .4; for (let i = 0; i <= Math.round(2 * F / st); i++) ax.push(-F + i * st);
  let s = st, x = F; while (x < 1800) { s *= 1.22; x += s; ax.push(x); ax.unshift(-x); }
  const n = ax.length, pos = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), idx = new Uint32Array((n - 1) * (n - 1) * 6);
  const sand = des(C(PAL.sand), .15), sandD = des(C(PAL.sandDark), .15), sandL = des(C(PAL.sandLight), .15), dirt = des(C(PAL.dirt), .15), floor = mix3(caveWall, limeS, .55);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = ax[i], Z = ax[j], k = (j * n + i) * 3; pos[k] = X; pos[k + 1] = L.groundH(X, Z); pos[k + 2] = Z;
    let c = mix3(sand, sandL, sst(.3, .7, fbm(X * .06 + 11, Z * .06 + 3))); c = mix3(c, sandD, .6 * sst(.48, .7, fbm(X * .23 + 40, Z * .23 + 7)));
    if (Math.abs(X) < 60 && Math.abs(Z) < 60) {
      const d = L.pathDist(X, Z), e = (fbm(X * .9 + 2, Z * .9 + 8) - .5) * .9; c = mix3(c, mul(dirt, .8), .92 * (1 - sst(1.2 + e, 2.5 + e, d)));   // trodden darker soil by the path
      c = mix3(c, floor, .85 * sst(-13.0, -17.5, Z) * (1 - sst(4.6, 6.6, Math.abs(X - CV.xc))));                                              // cave floor
    }
    const v = .93 + .14 * fbm(X * 1.7 + 5, Z * 1.7 + 1, 2); col[k] = c[0] * v; col[k + 1] = c[1] * v; col[k + 2] = c[2] * v;
  }
  let q = 0; for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx[q++] = a; idx[q++] = c; idx[q++] = b; idx[q++] = b; idx[q++] = c; idx[q++] = d; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'terrain'; return m;
}

// ── massif: every bed from stackLayers is split into 1-3 slabs (the top one has the full outline, the lower ones are inset = overhangs and dark joints); the main massif is cut under the arch ──
function buildMassif(G) {
  const cand = [], cutSubs = [], over = [], face = [];
  for (const M of L.STACKS) { const R = rng(M.seed * 31 + 3);
    for (const l of L.stackLayers(M)) { const th = l.y1 - l.y0, ym = (l.y0 + l.y1) / 2, brow = M.cave && ym > 6.6 && ym < 9.6;
      let out = L.stackOutline(M, ym, l.k);
      if (M.cave && ym < 9.6) { const zF = (brow ? -14.5 : -15.4 - .1 * Math.max(ym, 0)) + (R() - .5) * .6;   // face around the mouth: the beds step forward into the plane of the arch (otherwise the east side of the mouth would recede by 4 m), an overhang above the arch
        out = out.map(([x, z]) => z < M.cz ? [x, z] : [x, z + (1 - sst(6.3, 8.6, Math.abs(x - CV.xc))) * Math.max(0, zF - z)]); }
      out = orient(out);
      const nsub = th > 1.05 ? 2 : 1, cuts = [l.y0];   // thick slabs (0.5-1.1 m): the lower one is inset = an overhang and a dark joint
      if (nsub === 2) cuts.push(l.y0 + th * lerp(.36, .56, R())); if (nsub === 3) cuts.push(l.y0 + th * lerp(.27, .36, R()), l.y0 + th * lerp(.58, .7, R())); cuts.push(l.y1);
      for (let s = 0; s < nsub; s++) {
        const y0 = cuts[s], y1 = cuts[s + 1], top = s === nsub - 1, ins = top ? 0 : (s === nsub - 2 ? lerp(.3, .55, R()) : lerp(.12, .42, R())), poly = ins ? insetPoly(out, ins) : out, sd = M.seed * 7.1 + l.k * 3.3 + s * 1.9;
        let pieces = [poly], hw = 0, xl = 0, xr = 0;
        if (M.cave && y0 < CV.h - .3) { hw = L.caveHalfWidth(y0 + .25 * (y1 - y0));
          if (hw > .5) { hw += R() * .3; xl = CV.xc - hw - R() * .25; xr = CV.xc + hw + R() * .25;
            pieces = [clipPoly(poly, 0, xl, false), clipPoly(poly, 0, xr, true), clipPoly(clipPoly(clipPoly(poly, 0, xl - .4, true), 0, xr + .4, false), 1, CV.zBack + (R() - .5) * 2, false)]; } else hw = 0; }
        const tone = lerp(.85, 1.09, R()) * (top ? 1.03 : .94), warm = R(), r = Math.min(.3, (y1 - y0) * .36), rec = { y0, y1, xl, xr };
        let dark = [];
        const col = (k, x, y, z, i) => { if (dark[i] && k > 1) return mix3(mul(lime, tone * .5), mul(jointC, .45), .5);
          const base = mix3(lime, limeW, clamp(warm * .5 + .9 * (fbm(x * .13 + 3, z * .13 + y * .21) - .3))), v = tone * (.9 + .2 * fbm(x * .5 + y * 1.1 + 5, z * .5 - y * .6, 3));
          if (k <= 2) return mix3(mul(base, v * .8), mul(jointC, .45), k === 0 ? .9 : k === 1 ? .72 : .5);            // bottom edge = dark joint
          return mul(base, v * [0, 0, 0, .64, .97, 1, 1.1, 1.19, 1.08][k]); };                                         // band above it darker, top edge = light rim
        const bulge = (i, x, z, k) => .5 * (fbm(x * .3 + sd, z * .3 + sd * .3, 2) - .5) + .17 * (fbm(x * 1.1 + sd, z * 1.1 + sd * .3) - .5) + .06 * (fbm(x * 2.6 + sd, z * 2.6, 2) - .5) + (k >= 3 && k <= 5 ? .03 : 0);
        pieces.forEach((pc, pi) => { if (pc.length < 3 || Math.abs(polyArea(pc)) < 1.2) return;
          // vertical joints: notches in the outline (blocks), their bottom is dark
          const NP = orient(chaikin(resample(pc, 1.1), 1)), Q = []; dark = [];
          for (let i = 0; i < NP.length; i++) { const a = NP[i], b = NP[(i + 1) % NP.length], ex = b[0] - a[0], ez = b[1] - a[1], ln = Math.hypot(ex, ez); Q.push(a); dark.push(0);
            if (ln > .32 && !brow && y0 < 6.4 && R() < .14) { const dp = lerp(.13, .26, R()), hw_ = Math.min(.1, ln * .25), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; Q.push([mx - ex / ln * hw_, mz - ez / ln * hw_], [mx - ez / ln * dp, mz + ex / ln * dp], [mx + ex / ln * hw_, mz + ez / ln * hw_]); dark.push(0, 1, 0); } }
          const info = slab(G, Q, y0, y1, r, col, bulge), P = info.poly, N = info.N;
          if (hw && pi < 2) { let zf = -1e9; for (const p of P) if (Math.abs(p[0] - (pi ? xr : xl)) < 1.3 && p[1] > zf) zf = p[1]; rec[pi ? 'zr' : 'zl'] = zf; rec[pi ? 'right' : 'left'] = P; }
          if (!hw && M.cave && y0 > 5 && y0 < 9.8) over.push({ y0, y1, poly: P });
          // candidate spots (for small animals): under the top slab of a bed (the lower one is inset) and under the overhang above the mouth
          const under = top && nsub > 1, lip = brow && s === 0;
          if ((under || lip) && y0 > 1.0 && y0 < 9.7) P.forEach((p, i) => { if (i % 2 || dark[i] || dark[i - 1] || dark[i + 1]) return; const ox = -N[i][0], oz = -N[i][1]; if (!(oz > .3 || ox > .55)) return;
            if (hw && Math.abs(p[0] - CV.xc) < hw + 1.0 && p[1] < CV.zFront + 2) return;
            if (lip && !under && !(Math.abs(p[0] - CV.xc) < 5.5 && p[1] > M.cz)) return;
            const q = lip && !under ? .34 : .2; cand.push({ p: new THREE.Vector3(p[0] - ox * q, y0 - .09, p[1] - oz * q), n: new THREE.Vector3(ox, 0, oz) }); });
        });
        if (hw && rec.left && rec.right) { rec.zf = Math.min(rec.zl, rec.zr); cutSubs.push(rec); face.push([(y0 + y1) / 2, rec.zf]); }
      }
    }
  }
  // face of the massif at the mouth as a line z(y): the depth for the inside darkening is measured from it
  let sy = 0, zParam = 0, syy = 0, syz = 0, nf = 0; for (const [y, z] of face) if (y > -.3 && y < 6.6) { sy += y; zParam += z; syy += y * y; syz += y * z; nf++; }
  const k = nf > 1 ? (nf * syz - sy * zParam) / (nf * syy - sy * sy) : -.45, z0 = nf ? (zParam - k * sy) / nf : CV.zFront - 1.2;
  cutSubs.sort((a, b) => a.y0 - b.y0); over.sort((a, b) => a.y0 - b.y0);
  return { cand, cutSubs, over, fit: { z0, k } };
}

// ── tunnel lining: (u along 0-1 from the face to the back, v around 0-1 from the east foot over the ceiling to the west one) -> point. At the face it is widened and hidden in the rock, 5.5 m in there is a throat ──
function makeLining(fit) {
  const zEnd = CV.zBack - 1, LS = 1.7, knots = [[0, .92], [2.2, .9], [4.6, .66], [7.2, .72], [12, .76], [19, .7], [22.5, .22]];
  const sD = D => { if (D <= 0) return knots[0][1]; for (let i = 1; i < knots.length; i++) if (D <= knots[i][0]) return lerp(knots[i - 1][1], knots[i][1], sst(knots[i - 1][0], knots[i][0], D)); return knots[knots.length - 1][1]; };
  const zs = v => fit.z0 + fit.k * clamp(CV.h * .8 * Math.sin(Math.PI * v), 0, 7);
  const F = (u, v) => { const sn = Math.sin(Math.PI * v), cs = Math.cos(Math.PI * v), zf = zs(v), z = lerp(zf - LS, zEnd, Math.pow(u, 1.5)), D = CV.zFront - z;
    const s = Math.max(sD(D), 1.25 * (1 - sst(LS + .2, LS + 1.6, zf - z))), lump = 1 + .2 * (fbm(v * 7 + 3, z * .42 + 9) - .5) + .09 * (fbm(v * 19 + 1, z * 1.15) - .5);
    const yf = L.groundH(CV.xc, z) - .8, a = CV.w / 2 * s * lump, hc = (CV.h * s - .15 - yf) * lump;
    return [CV.xc + a * Math.sign(cs) * Math.pow(Math.abs(cs), .9), yf + hc * Math.pow(sn, .85), z]; };
  F.uOf = (D, v) => { const zf = zs(v) - LS; return Math.pow(clamp((zf - (CV.zFront - D)) / (zf - zEnd)), 1 / 1.5); };
  return F;
}

export function buildRock(G) {
  const R = rng(3607), mas = buildMassif(G), fit = mas.fit;
  caveU.uCaveZ.value.set(fit.z0 - .25, fit.k, 5, .012);
  // lining
  const F = makeLining(fit), NU = 76, NV = 60, pos = [], idx = [];
  for (let i = 0; i <= NU; i++) for (let j = 0; j <= NV; j++) pos.push(...F(i / NU, j / NV));
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * (NV + 1) + j, b = a + NV + 1, c = b + 1, d = a + 1; idx.push(a, b, c, a, c, d); }
  { const nn = smoothNormals(pos, idx), m = (Math.round(NU / 2) * (NV + 1) + NV / 2) * 3; if (nn[m + 1] > 0) for (let t = 0; t < idx.length; t += 3) { const q = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = q; } }
  const e = F(1, .5), ce = pos.length / 3; pos.push(CV.xc, e[1] - 1, e[2] - .6);                                                                  // plug at the end (facing south)
  for (let j = 0; j < NV; j++) { const a = NU * (NV + 1) + j, b = a + 1, nz = (pos[ce * 3] - pos[a * 3]) * (pos[b * 3 + 1] - pos[a * 3 + 1]) - (pos[ce * 3 + 1] - pos[a * 3 + 1]) * (pos[b * 3] - pos[a * 3]); if (nz > 0) idx.push(a, ce, b); else idx.push(a, b, ce); }
  const inC = (x, y, z) => mul(mix3(mul(limeS, .85), caveWall, sst(.5, 4, CV.zFront - z)), .82 + .36 * fbm(x * .6 + y, z * .6, 3));   // the rock inside is darker from the start of the lining: the mouth reads as a hole, not as a wall
  G.mesh(pos, idx, (k, x, y, z) => inC(x, y, z));

  const cam = L.P.caveCam, xs = z => cam.x + (0 - cam.x) * (z - cam.z) / (0 - cam.z);   // x of the line of sight of the tunnel camera (P.caveCam looking out at the mark)
  const floorY = (x, z) => L.groundH(x, z);
  // stalactites on the ceiling: only short ones in the middle third and above the line of sight
  for (let i = 0; i < 88; i++) {
    const D = i < 62 ? lerp(4.2, 9.5, Math.pow(R(), 1.5)) : lerp(9.5, 19.5, R()), v = lerp(.1, .9, R()), p = F(F.uOf(D, v), v), fy = floorY(p[0], p[2]); if (p[1] - fy < 2.6) continue;
    const mid = Math.abs(p[0] - CV.xc) < CV.w / 6 + .25, d = p[2] - cam.z; let mx = p[1] - fy - 2.3;
    if (mid) mx = Math.min(mx, p[1] - 4.0); if (d > 0 && Math.abs(p[0] - xs(p[2])) < 1.4) mx = Math.min(mx, p[1] - (cam.y + .3 + .12 * d));   // centre of the mouth kept free (spikes above 4 m), the view to the mark kept free
    if (mx < .18) continue; const len = Math.min(mid ? lerp(.2, .6, R()) : lerp(.45, 1.9, Math.pow(R(), 1.3)), mx);
    spike(G, [p[0], p[1] + .14, p[2]], len + .14, .07 + len * .085, -1, i * 3.3 + 1, (x, y, z, t) => mul(inC(x, y, z), 1 - .25 * t));
  }
  const ceiling = []; for (let a = 0; a < 5; a++) for (let b = 0; b < 4; b++) { const D = lerp(3.5, 8.6, (a + R()) / 5), v = lerp(.22, .78, (b + R()) / 4), p = F(F.uOf(D, v), v); ceiling.push(new THREE.Vector3(p[0], p[1] - .07, p[2])); }
  // stalagmites and scree by the walls (the path, the middle third and the view to the mark stay free)
  const wallX = (D, side) => Math.min(Math.abs(F(F.uOf(D, side > 0 ? .07 : .93), side > 0 ? .07 : .93)[0] - CV.xc), CV.w / 2 - .1);
  const free = (x, z, m) => L.pathDist(x, z) > 1.5 + m && Math.abs(x - CV.xc) > CV.w / 6 + m && !(z > cam.z && Math.abs(x - xs(z)) < 1.15 + m);
  for (let i = 0; i < 60; i++) {
    const D = 1.0 + 19 * Math.pow(R(), 1.5), side = R() < .5 ? -1 : 1, aw = wallX(D, side), xo = side * lerp(2.0, aw - .2, Math.pow(R(), .55)), x = CV.xc + xo, z = CV.zFront - D; if (!free(x, z, .25)) continue;
    const h = lerp(.3, 1.5, Math.pow(R(), 1.6)) * (.55 + .6 * Math.abs(xo) / aw);
    spike(G, [x, floorY(x, z) - .1, z], h + .1, .11 + h * .17, 1, i * 5.1 + 400, (x_, y, z_, t) => mul(inC(x_, y, z_), 1 - .15 * t));
  }
  for (let i = 0; i < 90; i++) {
    const D = -1.2 + 20 * Math.pow(R(), 1.3), side = R() < .5 ? -1 : 1, aw = D < 2.5 ? CV.w / 2 + .6 : wallX(D, side), xo = side * (aw - lerp(.05, 1.7, Math.pow(R(), 1.5))), x = CV.xc + xo, z = CV.zFront - D, r = lerp(.1, .42, Math.pow(R(), 1.7)); if (!free(x, z, r * .5)) continue;
    const tone = lerp(.85, 1.08, R()); blob(G, { c: [x, floorY(x, z) + r * .18, z], r: [r, r * lerp(.55, .8, R()), r * lerp(.7, 1, R())], yaw: R() * 6.28, seed: i * 2.7 + 50, detail: 2, lump: .3, chips: 3,
      col: (x_, y, z_, ny, hr) => mul(D < 1.5 ? mix3(lime, limeW, .3) : inC(x_, y, z_), tone * lerp(.62, 1, sst(0, .3, hr)) * (1 + .08 * ny)) });
  }
  // stalactites on the rim of the mouth (outside): they hang from the bottom of the slabs that form the arch; short ones in the middle
  const rim = xo => { let sub = null, side = xo < 0 ? 0 : 1, x = CV.xc + xo;
    for (const c of mas.cutSubs) if (x < c.xl - .45 || x > c.xr + .45) { sub = c; break; }
    const P = sub ? (side ? sub.right : sub.left) : (mas.over[0] || {}).poly; if (!P) return null; let zf = -1e9; for (const p of P) if (Math.abs(p[0] - x) < .8 && p[1] > zf) zf = p[1];
    return zf < -1e8 ? null : [x, (sub ? sub.y0 : mas.over[0].y0) + .1, zf - lerp(.42, .9, R())]; };
  for (const xo of [-4.75, -4.2, -3.55, -2.9, -2.2, -1.45, -.6, .5, 1.3, 2.1, 2.85, 3.5, 4.15, 4.7]) { const b = rim(xo + (R() - .5) * .3); if (!b) continue;
    const len = Math.abs(xo) < 1.8 ? lerp(.22, .42, R()) : lerp(.45, 1.3, R()), tone = lerp(.86, 1.02, R());
    spike(G, b, len + .1, .08 + len * .1, -1, xo * 7.7 + 900, (x, y, z, t) => mul(mix3(lime, limeW, .4), tone * (1 - .22 * t))); }

  // boulders around the action: [x, z, radius]; none on the path, at the mark, in the shack or in the rock
  const S = L.SHACK, cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), boulders = [];
  const LIST = [[2.7, -2.9, .62], [-3.1, -1.7, .5], [4.5, 1.7, 1.05], [-2.7, 3.2, .28], [6.6, 6.2, 1.2], [4.7, 9.6, .55], [8.6, 1.4, .8], [1.9, -11.6, .85], [-9.3, -9.0, 1.1], [-7.3, -11.4, .55], [3.9, -9.4, .45], [-8.6, 2.2, 1.25], [-7.7, 11.2, .9], [5.3, 14.6, 1.0], [-1.7, 13.3, .42], [10.6, -6.4, 1.2], [-12.6, -3.8, 1.25]];
  const okSpot = (x, z, r) => { const dx = x - S.x, dz = z - S.z, lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
    return L.pathDist(x, z) > L.PATH_W / 2 + .55 + r && Math.hypot(x, z) > 1.5 + r && !(Math.abs(lx) < S.w / 2 + S.gable + r + .5 && Math.abs(lz) < S.d / 2 + S.eave + r + .5) && L.rockTop(x, z) === null && L.rockTop(x + r, z) === null && L.rockTop(x - r, z) === null && L.rockTop(x, z - r) === null; };
  const rockCol = (tone, warm) => (x, y, z, ny, hr) => mul(mix3(mix3(lime, limeW, warm), sandC, .5 * (1 - sst(.02, .16, hr))), tone * (.86 + .24 * fbm(x * 1.3 + y * 2, z * 1.3, 3)) * lerp(.6, 1, sst(0, .25, hr)) * (1 + .1 * sst(.2, .9, ny)));
  LIST.forEach(([x, z, r], i) => { if (!okSpot(x, z, r)) { console.warn('desert cave: boulder ' + i + ' skipped (collides)'); return; }
    const ry = r * lerp(.6, .8, R()), rz = r * lerp(.75, 1.05, R()), yb = Math.min(floorY(x, z), floorY(x + r * .7, z), floorY(x - r * .7, z), floorY(x, z + r * .7), floorY(x, z - r * .7));
    blob(G, { c: [x, yb - .06 + .42 * ry, z], r: [r, ry, rz], yaw: R() * 6.28, seed: i * 9.1 + 5, detail: r > .7 ? 8 : 5, lump: .26, chips: 6, col: rockCol(lerp(.9, 1.06, R()), R()) }); boulders.push({ x, z, r });
    for (let k = 0, nk = r > .7 ? 3 : 1; k < nk; k++) { const a = R() * 6.28, q = r * lerp(1.05, 1.45, R()), sx = x + Math.cos(a) * q, zParam = z + Math.sin(a) * q, sr = lerp(.12, .3, R()); if (!okSpot(sx, zParam, sr)) continue;
      blob(G, { c: [sx, floorY(sx, zParam) + sr * .2, zParam], r: [sr, sr * lerp(.55, .8, R()), sr * lerp(.7, 1, R())], yaw: R() * 6.28, seed: i * 3.3 + k * 17 + 70, detail: 3, lump: .28, chips: 4, col: rockCol(lerp(.86, 1.05, R()), R()) }); } });
  return { cand: mas.cand, ceiling, boulders, fit, lining: F };
}

// ── small stones on the sand (instances): in low sun they cast long shadows and catch the light on their edges ──
export function buildScatter(mat, G) {
  const R = rng(5150), S = L.SHACK, cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), N = 2400;
  blob(G, { c: [0, 0, 0], r: [1, .62, .8], seed: 3, detail: 1, lump: .35, chips: 3, cut: .35, col: (x, y, z, ny, hr) => { const v = lerp(.55, 1, sst(0, .45, hr)) * (1 + .1 * ny); return [v, v, v]; } });
  const im = new THREE.InstancedMesh(G.build(), mat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3(), c = new THREE.Color(), cols = [lime, limeW, C(PAL.pebble), C(PAL.sandDark), limeS]; let n = 0;
  for (let i = 0; i < 14000 && n < N; i++) { let x, z;
    if (R() < .62) { const pt = L.pathAt(R() * L.PATH_LEN * .8), o = (R() < .5 ? -1 : 1) * (1.3 + 3.4 * Math.pow(R(), 1.7)); x = pt.x - pt.tz * o; z = pt.z + pt.tx * o; } else { const a = R() * 6.283, d = 3 + 27 * Math.sqrt(R()); x = Math.cos(a) * d; z = 3 + Math.sin(a) * d * .85; }
    const dx = x - S.x, dz = z - S.z, lx = dx * cy - dz * sy, lz = dx * sy + dz * cy;
    if (L.pathDist(x, z) < 1.3 || L.rockTop(x, z) !== null || (Math.abs(lx) < S.w / 2 + .25 && Math.abs(lz) < S.d / 2 + .25)) continue;
    const r = lerp(.025, .12, Math.pow(R(), 2.4)), k = cols[Math.floor(R() * cols.length)], t = lerp(.75, 1.08, R());
    m.compose(p.set(x, L.groundH(x, z) + r * .1, z), q.setFromEuler(e.set((R() - .5) * .5, R() * 6.283, (R() - .5) * .5)), sc.set(r, r * lerp(.7, 1.1, R()), r * lerp(.7, 1.2, R()))); im.setMatrixAt(n, m); im.setColorAt(n, c.setRGB(k[0] * t, k[1] * t, k[2] * t)); n++; }
  im.count = n; im.castShadow = im.receiveShadow = true; im.name = 'pebbles'; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.computeBoundingSphere();
  return im;
}
