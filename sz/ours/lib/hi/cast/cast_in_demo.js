// cast/cast_in_demo.js (Cons & Coins): the sheet of the Indian cast in the pack's studio (?m=cast/cast_in_demo; t = frame index). A copy of cast/costumes_civil_demo.js.
// ?who=kurta,saree picks CAST_IN keys (default: all). ?set=turn | side | face | walk | line (default turn):
//   turn: per character the pack's five-view turnaround · side: per character three frames (3/4 front, side, 3/4 back): the pack character it was copied from (left) and ours (right), same pose and camera
//   face: per character six expressions · walk: per character eight phases of one walk cycle, seen from the side and at 3/4 · line: all chosen characters in a row with the pack hero at the left for scale
// Frame order: character by character.
import * as THREE from 'three';
import { CAST_IN as ACCEPTED, CAST_OPEN, exOf } from './cast_in.js';
const CAST_IN = { ...ACCEPTED, ...CAST_OPEN };
import { CAST } from './costumes.js';
import { CAST_CIVIL } from './costumes_civil.js';
import { CAST_MILITARY } from './costumes_military.js';

const Q = new URLSearchParams(location.search), PACK = { ...CAST_MILITARY, ...CAST_CIVIL, ...CAST }, FR = Math.PI / 2;
const K = (Q.get('who') || Object.keys(CAST_IN).join(',')).split(',').map(s => s.trim()).filter(k => CAST_IN[k]), SET = Q.get('set') || 'turn';
export const FACES = ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'];
const TILT = { laugh: [-.14, .2], surprise: [0, .04], worry: [.08, 0] }, ARM0 = [.04, .4, -.8];

export async function demo(ctx) {
  const R = await import('./figure.js'); window.RIG = R;
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: Q.get('bg') || '#cdc4b8' });
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), all = [], V = [], mk = d => { const p = R.make(ctx, d); all.push(p); return p; };
  const pose = (d, p, x, yaw, t, e, o = {}) => { const s = R.stand(p.G, [x, 0, o.z || 0], yaw, t, { crouch: d.bow ? .95 : .972, seed: o.seed || 1 }), F = V3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V3(0, 1, 0).cross(F), a = d.arm || ARM0;
    if (d.bow) for (const [kk, sg] of [['L', 1], ['R', -1]]) s.feet[kk].pole = Lv.clone().multiplyScalar(sg * d.bow * 1.6).addScaledVector(F, .35);
    return { ...s, hands: { L: { a }, R: { a } }, E: R.expr(exOf(d, e, R.EX)), ...(o.head ? { head: o.head } : {}) }; };
  if (SET === 'turn') for (const k of K) { const d = CAST_IN[k], P = [0, 1, 2, 3, 4].map(() => mk(d)); V.push({ cam: [[0, 1.4, 21], [0, 1.1, 0], 24], d: P.map((p, i) => [p, pose(d, p, (i - 2) * (d.sp || 1), FR - i * Math.PI / 4, 1 + i, 'calm')]) }); }
  if (SET === 'side') for (const k of K) { const d = CAST_IN[k], q = PACK[d.from], a = mk(q), b = mk(d); for (const y of [FR - .35, 0, -FR - .5]) V.push({ cam: [[0, 1.25, 8.6], [0, .98, 0], 24], d: [[a, pose(q, a, -.5, y, 1, 'calm')], [b, pose(d, b, .5, y, 1, 'calm')]] }); }
  if (SET === 'face') for (const k of K) { const d = CAST_IN[k], p = mk(d), hy = R.standY(p.G) * .972 + p.G.TL + p.G.R * p.G.neck; for (const e of FACES) { const [tl, pi] = TILT[e] || [0, 0]; V.push({ cam: [[0, hy + .1, 3.2], [0, hy + .12, 0], 30], d: [[p, pose(d, p, 0, FR - .18, 3, e, { head: { tilt: tl, pitch: pi, yaw: 0 } })]] }); } }
  if (SET === 'walk') for (const k of K) { const d = CAST_IN[k], P = Array.from({ length: 8 }, () => mk(d)), st = d.stride || .8;   // two rows of four phases: side view, then 3/4 toward the camera
    for (const yaw of [0, .95]) V.push({ cam: [[0, 1.2, 18.5], [0, 1.0, 0], 24], d: P.slice(yaw ? 4 : 0, yaw ? 8 : 4).map((p, i) => { const x = (i - 1.5) * 1.05, s = (i + (yaw ? .5 : 0)) / 4 * st, f = [Math.cos(yaw), Math.sin(yaw)];
      return [p, { ...R.walk(p.G, q => [x + (q - s) * f[0], 0, (q - s) * f[1]], s, { stride: st, amp: d.amp ?? 1 }), E: R.expr(exOf(d, 'calm', R.EX)) }]; }) }); }
  if (SET === 'line') { const L = [['hero', CAST.hero], ...K.map(k => [k, CAST_IN[k]])], n = L.length, gap = 1.08, w = (n - 1) * gap + 1.4, dz = w / .5625 / (2 * Math.tan(12 * Math.PI / 180));
    V.push({ cam: [[0, 1.3, dz], [0, 1.05, 0], 24], d: L.map(([, d], i) => { const p = mk(d); return [p, pose(d, p, (i - (n - 1) / 2) * gap, FR + (i - (n - 1) / 2) * .06, 1 + i, 'calm')]; }) }); }
  return { dur: V.length, update(t) { const w = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-6)))], on = new Map(w.d); ctx.setCam(...w.cam); ctx.setFocus(8, { max: 0 }); for (const p of all) p.draw(on.get(p) || { on: false }, { t }); } };
}
