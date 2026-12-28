// props/ticket_stubs.js (Cons & Coins, on the Segment Zero engine): the TORN HALVES OF CARD TRAIN TICKETS of the 1890s: a loose heap, counted piles, single stubs for the hand.
// Buff card, a red band and a line of print cut off by the tear; the tear is real: a ragged edge that slopes through the card and shows its pale core.
// Facts and what is assumed: sz/ours/models/proof/ticket_stubs/rounds.md.
// Units: metres, drawn K = 1.4x. A stub lies in XZ, its cut end at -X, its torn end at +X, print up (+Y) and read from +Z.
//   heap(ctx, { n = 150, r = .1, seed = 3 }) → InstancedMesh, ORIGIN = the middle of the heap on the counter; every stub lies ON the ones below it
//   pile(ctx, { n = 24, seed = 5 }) → InstancedMesh, ORIGIN = the middle of the pile on the counter, n stubs of STUB.h each       stub(ctx, i) → Group 'ticket_stub <i>', ORIGIN = its cut (held) end; parts 'handle', 'stub body'
//   build(ctx, { scale = 1, parent }) → { group, set, grips, dims }: heap, two piles and two single stubs on a counter;  set() does nothing (nothing on them moves)
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import { mesh, paint, specks, rig, K } from './desk_kit.js';

export const STUB = { w: .035 * K, d: .031 * K, h: .0009 * K, hold: .008 * K };
const rnd = s => { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const N = 9, tear = Array.from({ length: N + 1 }, (_, j) => .0004 + .0030 * rnd(j * 3.7 + 2) + .0016 * Math.sin(j * .9));   // how far the tear bites in at each step along the edge

const faceMat = () => M.memo('ticket_stubs face', () => paint(512, 448, (g, w, h) => {
  g.fillStyle = '#e2cc92'; g.fillRect(0, 0, w, h); specks(g, w, h, 900, 'rgba(120,88,40,.16)', 3, 4); specks(g, w, h, 500, 'rgba(255,246,214,.25)', 3, 8);
  g.fillStyle = '#a5342a'; g.fillRect(0, 74, w, 74); specks(g, w, 150, 260, 'rgba(226,204,146,.22)', 3, 6);
  g.strokeStyle = '#2a2018'; g.lineWidth = 3; g.beginPath(); g.moveTo(22, 24); g.lineTo(w, 24); g.moveTo(22, h - 24); g.lineTo(w, h - 24); g.moveTo(22, 24); g.lineTo(22, h - 24); g.stroke();
  g.fillStyle = '#f0e2b8'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 50px Georgia, serif'; g.fillText('RETURN', w * .46, 113);
  g.fillStyle = '#2a2018'; g.font = '700 62px Georgia, serif'; g.fillText('CRUSH', w * .46, 208); g.font = '400 42px Georgia, serif'; g.fillText('TEXAS', w * .46, 266);
  g.textAlign = 'left'; g.font = 'italic 400 32px Georgia, serif'; g.fillText('Good for one passage only', 46, 328); g.fillText('on day of issue', 46, 374);
  g.save(); g.translate(w * .66, 300); g.rotate(-.3); g.strokeStyle = 'rgba(88,46,132,.55)'; g.lineWidth = 7; g.beginPath(); g.ellipse(0, 0, 104, 62, 0, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.ellipse(0, 0, 84, 46, 0, 0, 7); g.stroke(); g.restore();
}, { roughness: .82, envMapIntensity: .5 }));
const backMat = () => M.memo('ticket_stubs back', () => paint(128, 112, (g, w, h) => { g.fillStyle = '#d3bc84'; g.fillRect(0, 0, w, h); specks(g, w, h, 300, 'rgba(110,80,38,.18)', 2, 3); }, { roughness: .88, envMapIntensity: .5 }));
const edgeMat = () => M.memo('ticket_stubs edge', () => M.matte('#ead9ae', .92));

// the card from x0 to x1 along its length, standing on y = 0, z across; ends at STUB.w are torn, an end that meets the other piece is left open
function cardGeo(x0, x1, { dx = 0, h = STUB.h } = {}) {
  const P = [], U = [], g = new THREE.BufferGeometry(), torn = x1 >= STUB.w - 1e-6, d = STUB.d, Z = j => -d / 2 + d * j / N, xt = j => torn ? x1 - tear[j] - .0011 - .0006 * rnd(j + 50) : x1, xb = j => torn ? x1 - tear[j] : x1;
  const v = (x, y, z, flip) => { P.push(x + dx, y, z); U.push(flip ? 1 - x / STUB.w : x / STUB.w, .5 - z / d); }, quad = (a, b, c, e, f) => { for (const p of [a, b, c, a, c, e]) v(...p, f); }; let s = 0; const grp = m => { const n = P.length / 3; g.addGroup(s, n - s, m); s = n; };
  for (let j = 0; j < N; j++) quad([x0, h, Z(j)], [x0, h, Z(j + 1)], [xt(j + 1), h, Z(j + 1)], [xt(j), h, Z(j)]); grp(0);
  for (let j = 0; j < N; j++) quad([x0, 0, Z(j + 1)], [x0, 0, Z(j)], [xb(j), 0, Z(j)], [xb(j + 1), 0, Z(j + 1)], true); grp(1);
  if (torn) for (let j = 0; j < N; j++) quad([xt(j), h, Z(j)], [xt(j + 1), h, Z(j + 1)], [xb(j + 1), 0, Z(j + 1)], [xb(j), 0, Z(j)]);
  if (x0 < 1e-6) quad([x0, 0, -d / 2], [x0, 0, d / 2], [x0, h, d / 2], [x0, h, -d / 2]);
  quad([x0, 0, d / 2], [xb(N), 0, d / 2], [xt(N), h, d / 2], [x0, h, d / 2]); quad([xb(0), 0, -d / 2], [x0, 0, -d / 2], [x0, h, -d / 2], [xt(0), h, -d / 2]); grp(2);
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); return g;
}
function many(name, n) { const h = STUB.h * .97, m = new THREE.InstancedMesh(cardGeo(0, STUB.w, { dx: -STUB.w / 2, h }).translate(0, -h / 2, 0), [faceMat(), backMat(), edgeMat()], n); m.name = name; m.castShadow = m.receiveShadow = true; return m; }
const done = m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; m.computeBoundingBox?.(); m.computeBoundingSphere?.(); return m; };

export function heap(ctx, { n = 150, r = .1, seed = 3 } = {}) {
  const m = many('ticket_stubs heap', n), o = new THREE.Object3D(), C = .0035, R = Math.ceil((r + .06) / C), W = 2 * R + 1, H = new Float32Array(W * W), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), q1 = new THREE.Quaternion(), nrm = new THREE.Vector3();
  for (let i = 0; i < n; i++) { let best = null;
    // two dozen places are tried for every stub, it lies where it comes to rest lowest; the later ones nearer the middle, so the heap rises to a low mound
    for (let t = 0; t < 24; t++) { const e = i * 24 + t, a = rnd(seed * 31 + e * 7.1) * 6.283, q = rnd(seed * 17 + e * 3.3) ** .6 * (1 - .3 * i / n), x = Math.cos(a) * q * (r - .012), z = Math.sin(a) * q * (r - .012) * .8, yaw = rnd(e * 9.3 + seed) * 6.283, c = Math.cos(yaw), s = Math.sin(yaw), cells = [];
      for (let u = -STUB.w / 2; u <= STUB.w / 2 + 1e-6; u += STUB.w / 16) for (let v = -STUB.d / 2; v <= STUB.d / 2 + 1e-6; v += STUB.d / 14) { const px = x + u * c + v * s, pz = z - u * s + v * c, k = (Math.round(pz / C) + R) * W + Math.round(px / C) + R; cells.push([px - x, pz - z, k]); }
      // the plane it comes to rest on: the slope of what lies below, no steeper than 11°; card gives a little: inside the heap half of it may press into the edges below, near the top, where the lens sees it, next to nothing, and never through its face
      let sx = 0, sz = 0, xx = 0, zz = 0, mean = 0; for (const [p, w, k] of cells) mean += H[k] / cells.length; for (const [p, w, k] of cells) { sx += p * (H[k] - mean); sz += w * (H[k] - mean); xx += p * p; zz += w * w; }
      let gx = sx / xx, gz = sz / zz; const g = Math.hypot(gx, gz); if (g > .2) { gx *= .2 / g; gz *= .2 / g; }
      const need = cells.map(([p, w, k]) => H[k] - gx * p - gz * w).sort((A, B) => A - B), y = Math.max(0, need[Math.floor((i < n * .6 ? .5 : .92) * (need.length - 1))], i < n * .6 ? 0 : need.at(-1) - STUB.h * .95), low = Math.min(...cells.map(([p, w]) => y + gx * p + gz * w)), yy = y - Math.min(0, low), through = cells.reduce((a, [p, w, k]) => a + (H[k] > yy + gx * p + gz * w + STUB.h ? 1 : 0), 0) / cells.length, cost = yy + .04 * through;   // edges that would come through its face count against a place
      if (!best || cost < best.cost) best = { cost, x, z, yaw, gx, gz, y: yy, cells }; }
    const { x, z, yaw, gx, gz, y, cells } = best; for (const [p, w, k] of cells) H[k] = Math.max(H[k], y + gx * p + gz * w + STUB.h);
    nrm.set(-gx, 1, -gz).normalize(); o.position.set(x, y + STUB.h / 2, z); o.quaternion.setFromUnitVectors(up, nrm).multiply(q1.setFromAxisAngle(up, yaw)); if (rnd(i * 5.9 + seed) < .24) o.rotateX(Math.PI); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, col.setScalar(.86 + .14 * rnd(i * 2.3 + 1))); }
  return done(m);
}

export function pile(ctx, { n = 24, seed = 5 } = {}) {
  const m = many('ticket_stubs pile', n), o = new THREE.Object3D(), col = new THREE.Color();
  for (let i = 0; i < n; i++) { o.position.set((rnd(seed + i * 1.3) - .5) * .004, STUB.h * (i + .5), (rnd(seed * 3 + i * 2.2) - .5) * .004); o.rotation.set(0, (rnd(seed * 7 + i) - .5) * .08, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, col.setScalar(.88 + .12 * rnd(i * 3.1 + seed))); }
  return done(m);
}

export function stub(ctx, i = 1) {
  const g = new THREE.Group(), mats = [faceMat(), backMat(), edgeMat()]; g.name = 'ticket_stub ' + i;
  g.add(mesh(cardGeo(0, 2 * STUB.hold), mats, 'handle'), mesh(cardGeo(2 * STUB.hold, STUB.w), mats, 'stub body')); return g;
}

export function build(ctx, { scale = 1, parent = null } = {}) {
  const { group, inner } = rig('ticket_stubs', scale, parent), H = heap(ctx), A = pile(ctx, { n: 14, seed: 5 }), B = pile(ctx, { n: 9, seed: 8 }), a = stub(ctx, 1), b = stub(ctx, 2);
  B.name = 'ticket_stubs pile b'; H.position.set(-.03, 0, 0); A.position.set(.12, 0, -.05); B.position.set(.125, 0, .02); a.position.set(.075, 0, .085); a.rotation.y = .25; b.position.set(.135, 0, .095); b.rotation.y = -.35; inner.add(H, A, B, a, b);
  const set = () => api, api = { group, set, opens: [], sections: [], plain: 'pieces of card', fixed: {}, drawn: {}, grips: [{ kind: 'handle', name: 'handle', part: 'handle', at: [STUB.hold, 0, 0] }], dims: { w: .328 * scale, h: .05 * scale, d: .228 * scale } };
  return api;
}

export async function demo(ctx) {
  const { stage } = await import('../lib/stage.js'), O = build(ctx, { parent: ctx.scene });
  return stage(ctx, O, { kind: 'counter', views: [{ pos: [.08, .34, .52], look: [.02, .01, .01], fov: 34, set: {} }, { pos: [-.10, .13, .27], look: [-.03, .012, .01], fov: 34, set: {} }, { pos: [.17, .14, .27], look: [.12, .005, .05], fov: 34, set: {} }, { pos: [.30, .10, -.26], look: [.06, .01, -.01], fov: 34, set: {} }] });
}
