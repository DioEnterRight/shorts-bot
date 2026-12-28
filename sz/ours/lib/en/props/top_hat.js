// props/top_hat.js (Cons & Coins, on the Segment Zero engine): a man's BLACK SILK TOP HAT of the 1890s, off the head: a hollow crown that flares to its tip, silk plush, a ribbon band with
// a flat bow, a brim of real thickness rolled up at the two sides and bound with grosgrain, a leather sweatband with its small bow, a cream silk lining.
// Facts and what is assumed: sz/ours/models/proof/top_hat/rounds.md.
// Units: metres, drawn about 2x a real hat: it fits the puppet's head (cast/figure.js G0.R). ORIGIN = the edge of the brim where finger and thumb hold it (grip 'handle' of lib/staging.js track:
// the piece of the brim's binding there is named 'handle'); the hat stands on its brim, its middle HAT.mid from the origin along +X.
//   hat(ctx) → Group 'hat'                      for a film
//   build(ctx, { scale = 1, parent }) → { group, set, grips, dims };   set({ lie: 0..1 }) turns it over on to its crown (a look inside; a film leaves it at 0)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mesh, sheet, paint, specks, rig } from './desk_kit.js';

const { G } = M, TAU = Math.PI * 2, R = .26;                     // R: the puppet's head radius, the drawn hat is measured in it
export const HAT = { r0: .8 * R * .86, r1: .9 * R * .86, h: 1.0 * R, brim: 1.22 * R * .86, band: .2 * R };
HAT.mid = [HAT.brim, 0, 0];

const T = .0068, HB = .0052, RI = HAT.r0 - .004;                 // the brim's thickness, half the binding's, the brim's inner edge (inside the crown's wall)
const S1 = HAT.brim - HB - RI;                                   // from there to the middle of the binding's round edge
// the brim's middle line: a little higher at the crown than at the front and the back, rolled up at the sides (z)
const rise = (s, th) => HB + .006 * (1 - s) + .040 * Math.pow(Math.max(0, s), 2.6) * Math.sin(th) ** 2;
// a strip round the hat: prof = [[s 0..1, side -1..1 (under, over), out]] in order; the point is the middle line plus its normal
function around(prof, half, a0 = 0, a1 = TAU, n = 96, uw = 1) {
  const pos = [], uv = [], idx = [], k = prof.length;
  for (let i = 0; i <= n; i++) { const th = a0 + (a1 - a0) * i / n;
    prof.forEach(([s, side, out], j) => { const e = .001, dy = (rise(s + e, th) - rise(s - e, th)) / (2 * e * S1), l = Math.hypot(1, dy), nr = -dy / l, ny = 1 / l, tr = 1 / l, ty = dy / l;
      const r = RI + s * S1 + nr * side * half + tr * out * half, y = rise(s, th) + ny * side * half + ty * out * half;
      pos.push(r * Math.cos(th), y, r * Math.sin(th)); uv.push(th / TAU * uw, j / (k - 1)); }); }
  for (let i = 0; i < n; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = a + k; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (a1 - a0 > TAU - 1e-6) { const N = g.attributes.normal; for (let j = 0; j < k; j++) { const a = j, b = n * k + j, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, ...v); N.setXYZ(b, ...v); } }   // no seam in the light
  return g;
}
const line = (s0, s1, side, n) => Array.from({ length: n + 1 }, (_, i) => [s0 + (s1 - s0) * i / n, side, 0]);
const BRIM = [...line(0, .985, -1, 9), ...line(.985, 0, 1, 9)];                                                                    // under, then over; its outer edge is inside the binding
const BIND = [[.80, -.55, 0], ...line(.80, 1, -1, 5), ...Array.from({ length: 7 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * (i + 1) / 8; return [1, Math.sin(a), Math.cos(a)]; }), ...line(1, .80, 1, 5), [.80, .55, 0]];
const spline = (pts, n) => new THREE.SplineCurve(pts.map(p => new THREE.Vector2(...p))).getPoints(n).map(p => [p.x, p.y]);

export function build(ctx, { scale = 1, parent = null } = {}) {
  const { group, inner } = rig('hat', scale, parent), { r0, r1, h, band: bh } = HAT, cx = HAT.brim, y0 = rise(0, 0);
  const add = (geo, mat, name) => { const m = mesh(geo, mat, name, cx, 0, 0); inner.add(m); return m; };
  // silk plush: the nap brushed round the crown, so the light lies on it in soft upright bars with fine level lines in them
  const nap = sheet(512, 256, (c, w, hh) => { c.fillStyle = '#8c8c92'; c.fillRect(0, 0, w, hh); for (let i = 0; i < 240; i++) { const v = (i * 97) % 61 / 61; c.fillStyle = `rgba(${v > .5 ? '255,255,255' : '0,0,0'},${.03 + .05 * Math.abs(v - .5)})`; c.fillRect((i * 173) % w - 60, (i * 41) % hh, 160 + (i * 29) % 260, 1); } specks(c, w, hh, 2600, 'rgba(255,255,255,.08)', 1, 3); });
  nap.wrapS = nap.wrapT = THREE.RepeatWrapping; nap.repeat.set(3, 2); const rough = nap.clone(); rough.colorSpace = THREE.NoColorSpace;
  const silk = new THREE.MeshPhysicalMaterial({ color: '#1e1d23', map: nap, roughness: .95, roughnessMap: rough, specularIntensity: .22, sheen: .12, sheenRoughness: .5, sheenColor: new THREE.Color('#34343e'), envMapIntensity: .4 });   // no clear coat, little gloss: seen flat, the tip and the brim would mirror the bright wall and turn tan
  // ribbon: fine ribs across it
  const ribbon = (col, dark, n) => { const t = sheet(64, 64, (c, w, hh) => { c.fillStyle = col; c.fillRect(0, 0, w, hh); c.fillStyle = dark; for (let x = 0; x < w; x += 8) c.fillRect(x, 0, 3, hh); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(n, 1); return new THREE.MeshStandardMaterial({ map: t, roughness: .62, envMapIntensity: .7 }); };
  const wine = ribbon('#6a1e29', '#541620', 40), wineBow = ribbon('#6a1e29', '#541620', 5), gros = ribbon('#26262b', '#17171b', 60), grosBit = ribbon('#26262b', '#17171b', 60 * .13 / Math.PI);

  // the crown: one closed wall, waisted a little and flared to the tip, a crisp rounded edge at the top, the tip slightly domed. Hollow.
  const W = .007, side = spline([[r0, y0 + .001], [r0 * .994, h * .3], [r0 * 1.016, h * .55], [r1 * .963, h * .8], [r1, h - .009]], 18), edge = Array.from({ length: 5 }, (_, i) => { const a = Math.PI / 2 * (i + 1) / 5; return [r1 - .006 + .006 * Math.cos(a), h - .009 + .006 * Math.sin(a)]; }), tip = [[r1 * .75, h - .0012], [r1 * .4, h - .0002], [0, h]];
  const wall = side.map(([r, y]) => [r - W, Math.min(y, h - .012)]);
  const crown = new THREE.LatheGeometry([...side, ...edge, ...tip].map(p => new THREE.Vector2(Math.max(p[0], 1e-4), p[1])), 96), pile = silk.clone(); pile.vertexColors = true;
  // the tip is brushed flat in one piece: no rings of nap on it, and darker, for it faces the light
  { const P = crown.attributes.position, T = crown.attributes.uv, C = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const top = P.getY(i) > h - .0045; C.fill(top ? .4 : 1, i * 3, i * 3 + 3); if (top) T.setXY(i, .5, .5); } crown.setAttribute('color', new THREE.BufferAttribute(C, 3)); }
  add(crown, pile, 'hat crown');
  // the lining: cream silk down the inside of the wall and over the tip, a pale maker's oval with no name on it
  const cream = paint(512, 256, (c, w, hh) => { c.fillStyle = '#e4d6b6'; c.fillRect(0, 0, w, hh); for (let x = 0; x < w; x += 4) { c.fillStyle = `rgba(120,92,48,${.05 + .06 * ((x * 7) % 5) / 5})`; c.fillRect(x, 0, 1, hh); } specks(c, w, hh, 700, 'rgba(120,92,48,.14)', 2, 8); }, { roughness: .5, side: THREE.DoubleSide });
  add(new THREE.LatheGeometry([[0, h - .010], [r1 * .6, h - .0105], [r1 - W - .006, h - .0125], ...wall.slice(1, -1).reverse()].map(p => new THREE.Vector2(Math.max(p[0] - .0008, 1e-4), p[1])), 72), cream, 'hat lining');
  // the sweatband: brown leather, turned over the inside edge below, with a lace of stitches and a small cream bow at the back
  const leather = paint(512, 64, (c, w, hh) => { c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, w, hh); specks(c, w, hh, 2600, 'rgba(50,24,10,.16)', 1, 4); c.fillStyle = 'rgba(228,206,160,.85)'; for (let x = 2; x < w; x += 8) c.fillRect(x, 57, 5, 2); }, { roughness: .55 }), ys = y0 - T / 2 - .0012, rs = r0 - W;
  const sweat = spline([[rs + .0005, ys + .004], [rs - .0005, ys + .0008], [rs - .0035, ys], [rs - .0056, ys + .003], [rs * .985 - .0045, h * .28], [rs * .987 - .0046, h * .44]], 16);
  add(new THREE.LatheGeometry([...sweat, [rs * .987 - .003, h * .445], [rs * .987 - .0008, h * .443]].reverse().map(p => new THREE.Vector2(...p)), 72), leather, 'hat sweatband').material.side = THREE.DoubleSide;
  const silkBow = M.matte('#efe4c8', .5), bowIn = (dy, dz, rx, w2) => { const m = add(G.rbox(.0024, .011, w2, .0011), silkBow, 'hat lining bow'); m.position.set(cx - rs * .985 + .0062, ys + .05 + dy, dz); m.rotation.x = rx; };
  bowIn(0, -.012, .16, .024); bowIn(0, .012, -.16, .024); bowIn(-.0005, 0, 0, .008);

  // the ribbon band round the foot of the crown: a closed strip that follows the crown's own line, and its flat bow on the left side (+Z)
  const at = y => { let i = 1; while (i < side.length - 1 && side[i][1] < y) i++; const [a, b] = [side[i - 1], side[i]], k = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * k; }, yb = y0 + T / 2 + .0005, B0 = .0032;
  const strip = Array.from({ length: 7 }, (_, i) => { const y = yb + bh * i / 6; return [at(y) + B0, y]; });
  add(new THREE.LatheGeometry([[at(yb) - .001, yb], ...strip, [at(yb + bh) - .001, yb + bh]].map(p => new THREE.Vector2(...p)), 96), wine, 'hat band');
  const bow = (w2, h2, d, th, up, out) => { const g = G.rbox(w2, h2, d, d * .45, 2), rr = at(yb + bh / 2) + B0 + out, P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.PI / 2 - th - P.getX(i) / rr, r = rr + P.getZ(i) + (at(yb + bh / 2 + up + P.getY(i)) - at(yb + bh / 2)); P.setXYZ(i, r * Math.cos(a), yb + bh / 2 + up + P.getY(i), r * Math.sin(a)); } g.computeVertexNormals(); add(g, wineBow, 'hat band bow'); };
  bow(.050, bh * .84, .0036, -.135, 0, .0014); bow(.050, bh * .84, .0036, .135, 0, .0014); bow(.015, bh * .96, .0046, 0, 0, .0024);

  // the brim, and its bound edge in two pieces: the held piece at the origin is 'handle'
  add(around(BRIM, T / 2), silk, 'hat brim');
  const q = .13;   // half the held piece's angle (7 cm of edge)
  add(around(BIND, HB, Math.PI + q, 3 * Math.PI - q, 96), gros, 'hat brim binding');
  add(around(BIND, HB, Math.PI - q, Math.PI + q, 8), grosBit, 'handle');

  const set = ({ lie } = {}) => { if (lie != null) { inner.rotation.set(Math.PI * lie, 0, 0); inner.position.y = h * scale * lie; } return api; };
  const api = { group, set, opens: [], sections: [], plain: 'a hat: one hollow thing, nothing on it opens', fixed: { handle: 'the bound edge of the brim, sewn on', 'hat band': 'sewn on' }, drawn: {},
    grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [0, 0, 0] }], dims: { w: 2 * HAT.brim * scale, d: 2 * HAT.brim * scale, h: h * scale } };
  return api;
}

// for the film: the Group itself
export const hat = ctx => build(ctx).group;

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene }), c = HAT.brim;
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [c + .7, .55, 1.75], look: [c, .10, 0], fov: 32, set: { lie: 0 } }, { pos: [-.95, .30, 1.15], look: [c - .02, .10, .02], fov: 34, set: { lie: 0 } },
    { pos: [c + 1.95, .24, .02], look: [c, .11, 0], fov: 32, set: { lie: 0 } }, { pos: [c + .40, 1.35, 1.05], look: [c, .15, 0], fov: 34, set: { lie: 1 } }] });
}
