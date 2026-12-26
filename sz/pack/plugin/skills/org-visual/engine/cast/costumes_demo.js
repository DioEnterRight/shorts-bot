// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_demo.js: costume sheet demo in the studio (module query ?m=cast/costumes_demo; t = frame index, one frame per time unit).
// Export: demo(ctx) → { dur, update(t) }; also EXP = expression names per character. Characters come from CAST in ./costumes.js.
// ?who=hero,old,fireman picks the CAST keys to show (default: hero, old and fireman; add your own defs to CAST and list their keys here; who=all shows the whole CAST).
//   frames: one five-view turnaround per character (front, 3/4, side, 3/4 back, back), then six expressions per character; last frame: all of them together
//   (one line up to six characters, more stand in staggered rows of three).
import * as THREE from 'three';
import { CAST, exOf } from './costumes.js';

const Q = new URLSearchParams(location.search);
const K = (Q.get('who') === 'all' ? Object.keys(CAST).join(',') : Q.get('who') || 'hero,old,fireman').split(',').map(s => s.trim()).filter(k => CAST[k]), FR = Math.PI / 2;
export const EXP = { hero: ['calm', 'deadpan', 'smug', 'surprise', 'laugh', 'proud'], old: ['smug', 'laugh', 'yell', 'scared', 'strain', 'surprise'], fireman: ['calm', 'worry', 'effort', 'surprise', 'smile', 'gulp'],
  showman: ['calm', 'smile', 'smug', 'surprise', 'laugh', 'worry'], tycoon: ['calm', 'smug', 'angry', 'laugh', 'surprise', 'scared'], stoker: ['calm', 'smile', 'effort', 'surprise', 'tired', 'scared'],
  mayor: ['calm', 'proud', 'surprise', 'angry', 'worry', 'laugh'], aviator: ['calm', 'smug', 'laugh', 'surprise', 'angry', 'squint'], nurse: ['calm', 'smile', 'worry', 'surprise', 'angry', 'laugh'],
  captain: ['calm', 'laugh', 'think', 'surprise', 'angry', 'yell'], guard: ['calm', 'smile', 'worry', 'surprise', 'scared', 'strain'] };
const EXP0 = ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'];
const ARM = { hero: [.02, .3, -.86], old: [.06, .62, -.66], fireman: [.05, .5, -.76] }, ARM0 = [.04, .45, -.78];
const SP = { hero: .9, old: .95, fireman: 1.05 };
const TILT = { laugh: [-.14, .2], smug: [.12, 0], proud: [.08, .06], yell: [-.06, .12], scared: [.06, -.05], surprise: [0, .04], gulp: [.05, -.1], worry: [.08, 0], effort: [-.05, 0] };

export async function demo(ctx) {
  const R = await import('./figure.js'); window.RIG = R;
  await (await import('../world/studio.js')).build(ctx, { size: 2, color: '#cdc4b8' });
  const P = {}, all = []; for (const k of K) { P[k] = { turn: [0, 1, 2, 3, 4].map(() => R.make(ctx, CAST[k])), one: R.make(ctx, CAST[k]) }; all.push(...P[k].turn, P[k].one); }
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const crouch = k => CAST[k].bow ? .93 : .972;
  const pose = (k, x, yaw, t, e, o = {}) => {
    const d = CAST[k], G = P[k].one.G, s = R.stand(G, [x, 0, o.z || 0], yaw, t, { crouch: crouch(k) }), F = V3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V3(0, 1, 0).cross(F);
    if (d.bow) for (const [kk, sg] of [['L', 1], ['R', -1]]) s.feet[kk].pole = Lv.clone().multiplyScalar(sg * d.bow * 1.6).addScaledVector(F, .35);   // bow-legged: knees pushed outwards
    const a = ARM[k] || ARM0; return { ...s, hands: o.hands || { L: { a }, R: { a } }, E: R.expr(exOf(d, e, R.EX)), ...(o.head ? { head: o.head } : {}) };
  };
  const TURN = [[0, 1.4, 21], [0, 1.1, 0], 24];
  const headCam = k => { const G = P[k].one.G, hy = R.standY(G) * crouch(k) + G.TL + G.R * G.neck; return [[0, hy + .1, 3.2], [0, hy + .12, 0], 30]; };
  const V = [];
  for (const k of K) V.push({ cam: TURN, d: P[k].turn.map((p, i) => [p, pose(k, (i - 2) * (SP[k] || 1), FR - i * Math.PI / 4, 1 + i, 'calm')]) });
  for (const k of K) for (const e of (EXP[k] || EXP0)) { const [tl, pi] = TILT[e] || [0, 0]; V.push({ cam: headCam(k), d: [[P[k].one, pose(k, 0, FR - .18, 3, e, { head: { tilt: tl, pitch: pi, yaw: 0 } })]] }); }
  const n = K.length, gap = 1.3;
  if (n <= 6) { const dz = Math.max(9.6, ((n - 1) * gap + 1.6) / .3);
    V.push({ cam: [[0, 1.25, dz], [0, 1.05, 0], 30], d: K.map((k, i) => [P[k].one, pose(k, (i - (n - 1) / 2) * gap, FR + (i - (n - 1) / 2) * .35, 1 + i, 'calm')]) }); }
  else { const per = 3, rows = Math.ceil(n / per), gx = 1.3, gz = 2.6, zc = -(rows - 1) * gz * .5, D = 8 + rows * 3.2, el = .42;   // staggered rows of three, front row first, seen from above
    V.push({ cam: [[0, .9 + D * Math.sin(el), zc + D * Math.cos(el)], [0, .9, zc], 30], d: K.map((k, i) => { const r = Math.floor(i / per), j = i % per, m = Math.min(per, n - r * per), x = (j - (m - 1) / 2) * gx + (r % 2 ? .35 : -.35);
      return [P[k].one, pose(k, x, FR + (j - (m - 1) / 2) * .25, 1 + i, 'calm', { z: -r * gz })]; }) }); }
  return { dur: V.length, update(t) {
    const w = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-6)))], on = new Map(w.d);
    ctx.setCam(...w.cam); ctx.setFocus(8, { max: 0 });
    for (const p of all) p.draw(on.get(p) || { on: false }, { t });
  } };
}
