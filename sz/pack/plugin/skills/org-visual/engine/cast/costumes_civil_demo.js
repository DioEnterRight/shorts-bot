// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_civil_demo.js: costume sheet demo of the civil cast in the studio (module query ?m=cast/costumes_civil_demo; t = frame index, one frame per time unit).
// A copy of cast/costumes_military_demo.js reading CAST_CIVIL from ./costumes_civil.js. Export: demo(ctx) → { dur, update(t) }; also EXP = expression names per character.
// ?who=engineer_scarf,granny picks CAST_CIVIL keys (default: engineer_scarf, driver_woman, driver_green); who=all = the whole cast; who=town | race | peaks | line | office | cave | winter = one group (GROUPS).
//   frames: one five-view turnaround per character (front, 3/4, side, 3/4 back, back), then six expressions per character, then the line-up: all chosen characters with the pack hero
//   at the left for scale (one line up to eight figures, more stand in staggered rows of four seen from slightly above).
// ?front=1: one full-figure 3/4-front view per character before the other frames (frames 0 … n − 1; for before/after boards and look checks).
// ?vary=pikeman&n=8: rank-and-file variants instead (vary(key, i), i = 0 … n − 1): t 0 = the row in full figure (3/4 view), t 1 = the same row close at head height, t 2 = from behind,
// ?vary=staff&n=8: crowd variants instead (vary(key, i), i = 0 … n − 1; key staff = office staff in six garments): t 0 = the row in full figure (3/4 view), t 1 = the same row close at head height, t 2 = from behind,
import * as THREE from 'three';
import { CAST_CIVIL as CAST, GROUPS, vary, exOf } from './costumes_civil.js';
import { HERO } from './costumes.js';

const Q = new URLSearchParams(location.search), W = Q.get('who') || 'engineer_scarf,driver_woman,driver_green';
const K = (W === 'all' ? Object.keys(CAST) : GROUPS[W] || W.split(',')).map(s => s.trim()).filter(k => CAST[k]), FR = Math.PI / 2;
export const EXP = {
  engineer_scarf: ['calm', 'effort', 'smile', 'surprise', 'worry', 'laugh'], driver_woman: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], driver_green: ['calm', 'smile', 'surprise', 'worry', 'yell', 'laugh'],
  driver_stache: ['calm', 'smile', 'angry', 'yell', 'surprise', 'worry'], cyclist: ['calm', 'effort', 'smile', 'surprise', 'worry', 'laugh'], granny: ['calm', 'smile', 'worry', 'surprise', 'laugh', 'angry'],
  kid: ['calm', 'smile', 'laugh', 'surprise', 'worry', 'scared'], mayor_town: ['calm', 'proud', 'surprise', 'angry', 'worry', 'laugh'], reporter: ['calm', 'smile', 'surprise', 'worry', 'angry', 'laugh'],
  cameraman: ['calm', 'effort', 'smile', 'surprise', 'worry', 'laugh'], photographer: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], radio_reporter: ['calm', 'laugh', 'smile', 'surprise', 'worry', 'angry'],
  shopper: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], fireman_rival: ['calm', 'effort', 'smile', 'surprise', 'worry', 'angry'], lady_flowers: ['calm', 'smile', 'surprise', 'scared', 'laugh', 'angry'],
  gent_flatcap: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], worker_big: ['calm', 'effort', 'puff', 'surprise', 'laugh', 'angry'], worker_small: ['calm', 'scared', 'worry', 'surprise', 'laugh', 'yell'],
  cook_camp: ['calm', 'smug', 'smile', 'surprise', 'laugh', 'worry'], worker_miner: ['calm', 'smile', 'effort', 'surprise', 'worry', 'angry'], driver_quiet: ['calm', 'smug', 'deadpan', 'surprise', 'smile', 'worry'],
  cashier: ['calm', 'smile', 'worry', 'surprise', 'laugh', 'angry'], exec_leather: ['calm', 'smug', 'angry', 'surprise', 'laugh', 'deadpan'], chairman: ['calm', 'proud', 'angry', 'surprise', 'worry', 'smile'],
  director_f: ['calm', 'smile', 'surprise', 'worry', 'angry', 'laugh'], director_m: ['calm', 'smile', 'surprise', 'worry', 'angry', 'laugh'], director_bun: ['calm', 'smile', 'surprise', 'worry', 'angry', 'laugh'],
  staff_hoodie: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], staff_cardigan: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], staff_check: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'],
  staff_blouse: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], staff_polo: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'], staff_turtle: ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'],
  journalist: ['calm', 'smug', 'surprise', 'worry', 'laugh', 'angry'], editor: ['calm', 'smile', 'surprise', 'worry', 'angry', 'laugh'], printer: ['calm', 'smile', 'effort', 'surprise', 'worry', 'angry'],
  dentist: ['calm', 'yell', 'scared', 'surprise', 'laugh', 'worry'], farmer_sweater: ['calm', 'deadpan', 'smile', 'worry', 'surprise', 'laugh'] };
const EXP0 = ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'];
const ARM = { cook_camp: [.06, .55, -.72], worker_big: [.06, .6, -.68], printer: [.06, .55, -.72], kid: [.04, .35, -.82] }, ARM0 = [.04, .4, -.8];
const SP = { cook_camp: 1.1, worker_big: 1.05, chairman: 1.0, printer: 1.0, lady_flowers: 1.05 };
const TILT = { laugh: [-.14, .2], smug: [.12, 0], proud: [.08, .06], yell: [-.06, .12], scared: [.06, -.05], surprise: [0, .04], gulp: [.05, -.1], worry: [.08, 0], effort: [-.05, 0] };

export async function demo(ctx) {
  const R = await import('./figure.js'); window.RIG = R;
  await (await import('../world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' });
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z), all = [];
  const crouch = d => d.bow ? .95 : .972;
  const pose = (d, p, x, yaw, t, e, o = {}) => {
    const G = p.G, s = R.stand(G, [x, 0, o.z || 0], yaw, t, { crouch: crouch(d), seed: o.seed || 1 }), F = V3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V3(0, 1, 0).cross(F);
    if (d.bow) for (const [kk, sg] of [['L', 1], ['R', -1]]) s.feet[kk].pole = Lv.clone().multiplyScalar(sg * d.bow * 1.6).addScaledVector(F, .35);
    const a = ARM[d.name] || ARM0; return { ...s, hands: o.hands || { L: { a }, R: { a } }, E: R.expr(exOf(d, e, R.EX)), ...(o.head ? { head: o.head } : {}) };
  };
  const headCam = (p, d) => { const G = p.G, hy = R.standY(G) * crouch(d) + G.TL + G.R * G.neck; return [[0, hy + .1, 3.2], [0, hy + .12, 0], 30]; };
  const V = [];
  const vk = Q.get('vary');
  if (vk) {   // rank-and-file variants in a row
    const n = Math.max(1, Math.min(14, +(Q.get('n') || 8))), defs = Array.from({ length: n }, (_, i) => vary(vk, i)), ps = defs.map(d => R.make(ctx, d)), gap = .95; all.push(...ps);
    const row = (yaw, e) => defs.map((d, i) => [ps[i], pose(d, ps[i], (i - (n - 1) / 2) * gap, yaw, 1 + i, e, { seed: 1 + i })]), w = (n - 1) * gap + 1.2, dz = w / .5625 / (2 * Math.tan(15 * Math.PI / 180));
    V.push({ cam: [[0, 1.3, dz], [0, 1.1, 0], 30], d: row(FR + .35, 'calm') });
    V.push({ cam: [[0, 1.75, dz * .55], [0, 1.62, 0], 30], d: row(FR + .2, 'calm') });
    V.push({ cam: [[0, 1.3, dz], [0, 1.1, 0], 30], d: row(-FR + .3, 'calm') });
    defs.forEach((d, i) => V.push({ cam: headCam(ps[i], d), d: [[ps[i], pose(d, ps[i], 0, FR - .18, 3, 'calm', { head: { tilt: 0, pitch: 0, yaw: 0 }, seed: 1 + i })]] }));
  } else {
    const P = {}; for (const k of K) { P[k] = { turn: [0, 1, 2, 3, 4].map(() => R.make(ctx, CAST[k])), one: R.make(ctx, CAST[k]) }; all.push(...P[k].turn, P[k].one); }
    const TURN = [[0, 1.4, 21], [0, 1.1, 0], 24];
    if (Q.get('front')) for (const k of K) V.push({ cam: [[0, 1.12, 5.4], [0, 1.02, 0], 30], d: [[P[k].one, pose(CAST[k], P[k].one, 0, FR - .25, 1, 'calm')]] });   // ?front=1: one full-figure front view per character first
    for (const k of K) V.push({ cam: TURN, d: P[k].turn.map((p, i) => [p, pose(CAST[k], p, (i - 2) * (SP[k] || 1), FR - i * Math.PI / 4, 1 + i, 'calm')]) });
    for (const k of K) for (const e of (EXP[k] || EXP0)) { const [tl, pi] = TILT[e] || [0, 0]; V.push({ cam: headCam(P[k].one, CAST[k]), d: [[P[k].one, pose(CAST[k], P[k].one, 0, FR - .18, 3, e, { head: { tilt: tl, pitch: pi, yaw: 0 } })]] }); }
    // line-up with the pack hero at the left for scale
    const hero = R.make(ctx, HERO); all.push(hero); const L = [['hero', hero, HERO], ...K.map(k => [k, P[k].one, CAST[k]])], n = L.length;
    if (n <= 8) { const gap = 1.25, dz = Math.max(9.6, ((n - 1) * gap + 1.6) / .3);
      V.push({ cam: [[0, 1.25, dz], [0, 1.05, 0], 30], d: L.map(([k, p, d], i) => [p, pose(d, p, (i - (n - 1) / 2) * gap, FR + (i - (n - 1) / 2) * .2, 1 + i, 'calm')]) }); }
    else { const per = 4, rows = Math.ceil(n / per), gx = 1.3, gz = 2.4, zc = -(rows - 1) * gz * .5, D = 8.5 + rows * 2.6, el = .3;
      V.push({ cam: [[0, 1.0 + D * Math.sin(el), zc + D * Math.cos(el)], [0, 1.0, zc], 30], d: L.map(([k, p, d], i) => { const r = Math.floor(i / per), j = i % per, m = Math.min(per, n - r * per), x = (j - (m - 1) / 2) * gx + (r % 2 ? .35 : -.35);
        return [p, pose(d, p, x, FR + (j - (m - 1) / 2) * .2, 1 + i, 'calm', { z: -r * gz })]; }) }); }
  }
  return { dur: V.length, update(t) {
    const w = V[Math.max(0, Math.min(V.length - 1, Math.floor(t + 1e-6)))], on = new Map(w.d);
    ctx.setCam(...w.cam); ctx.setFocus(8, { max: 0 });
    for (const p of all) p.draw(on.get(p) || { on: false }, { t });
  } };
}
