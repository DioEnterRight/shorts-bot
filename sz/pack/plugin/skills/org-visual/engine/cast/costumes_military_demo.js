// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_military_demo.js: costume sheet demo of the military cast in the studio (module query ?m=cast/costumes_military_demo; t = frame index, one frame per time unit).
// A copy of cast/costumes_demo.js reading CAST_MILITARY from ./costumes_military.js. Export: demo(ctx) → { dur, update(t) }; also EXP = expression names per character.
// ?who=tanker,officer picks CAST_MILITARY keys (default: tanker, officer, officer_war); who=all = the whole cast; who=tank | sea | winter | fortress | oldarmy = one group (GROUPS).
//   frames: one five-view turnaround per character (front, 3/4, side, 3/4 back, back), then six expressions per character, then the line-up: all chosen characters with the pack hero
//   at the left for scale (one line up to eight figures, more stand in staggered rows of four seen from slightly above).
// ?front=1: one full-figure 3/4-front view per character before the other frames (frames 0 … n − 1; for before/after boards and look checks).
// ?vary=pikeman&n=8: rank-and-file variants instead (vary(key, i), i = 0 … n − 1): t 0 = the row in full figure (3/4 view), t 1 = the same row close at head height, t 2 = from behind,
//   then one head close-up per variant (t 3 … 3 + n − 1).
import * as THREE from 'three';
import { CAST_MILITARY as CAST, GROUPS, vary, exOf } from './costumes_military.js';
import { HERO } from './costumes.js';

const Q = new URLSearchParams(location.search), W = Q.get('who') || 'tanker,officer,officer_war';
const K = (W === 'all' ? Object.keys(CAST) : GROUPS[W] || W.split(',')).map(s => s.trim()).filter(k => CAST[k]), FR = Math.PI / 2;
export const EXP = {
  tanker: ['calm', 'smile', 'effort', 'surprise', 'laugh', 'angry'], officer: ['calm', 'smug', 'laugh', 'surprise', 'angry', 'scared'], officer_war: ['calm', 'smug', 'grin', 'surprise', 'scared', 'angry'],
  tank_crew: ['calm', 'smile', 'surprise', 'worry', 'yell', 'effort'], mechanic_old: ['calm', 'smile', 'deadpan', 'surprise', 'tired', 'laugh'],
  craftsman: ['calm', 'smile', 'deadpan', 'surprise', 'think', 'effort'], airman: ['calm', 'smile', 'surprise', 'effort', 'smug', 'worry'], airman_fly: ['calm', 'smile', 'surprise', 'effort', 'laugh', 'scared'],
  officer_navy: ['calm', 'smug', 'laugh', 'proud', 'surprise', 'scared'], admiral_uk: ['calm', 'proud', 'smile', 'surprise', 'angry', 'laugh'], admiral_de: ['calm', 'smile', 'think', 'surprise', 'worry', 'proud'],
  sniper_white: ['calm', 'deadpan', 'smile', 'surprise', 'effort', 'laugh'], officer_fi: ['calm', 'proud', 'angry', 'surprise', 'smile', 'yell'], soldier_fi: ['calm', 'smile', 'surprise', 'worry', 'effort', 'laugh'],
  soldier_su: ['calm', 'scared', 'surprise', 'worry', 'yell', 'gulp'], soldier_su_winter: ['calm', 'tired', 'scared', 'surprise', 'worry', 'angry'], officer_su: ['calm', 'angry', 'yell', 'surprise', 'smug', 'worry'],
  hunter_su: ['calm', 'smug', 'surprise', 'angry', 'laugh', 'scared'], guard_young: ['calm', 'proud', 'surprise', 'worry', 'laugh', 'scared'], guard_30: ['calm', 'smile', 'think', 'surprise', 'angry', 'tired'],
  guard_45: ['calm', 'tired', 'worry', 'surprise', 'angry', 'smile'], guard_old: ['calm', 'yell', 'tired', 'surprise', 'smile', 'worry'], guard_veteran: ['calm', 'smile', 'tired', 'laugh', 'surprise', 'worry'],
  general: ['calm', 'proud', 'angry', 'yell', 'surprise', 'smug'], general_night: ['calm', 'scared', 'surprise', 'tired', 'angry', 'gulp'], commander: ['calm', 'think', 'tired', 'surprise', 'angry', 'smile'],
  recruit: ['calm', 'worry', 'scared', 'gulp', 'surprise', 'smile'], soldier_stout: ['calm', 'smile', 'laugh', 'surprise', 'effort', 'puff'], soldier_tache: ['calm', 'angry', 'yell', 'smug', 'surprise', 'think'],
  spy: ['calm', 'smug', 'think', 'surprise', 'angry', 'worry'], cook: ['calm', 'laugh', 'smile', 'surprise', 'angry', 'worry'], farmer: ['calm', 'smug', 'laugh', 'surprise', 'effort', 'angry'],
  pikeman: ['calm', 'angry', 'surprise', 'yell', 'worry', 'laugh'], drummer: ['calm', 'laugh', 'surprise', 'worry', 'effort', 'smile'], army_officer: ['calm', 'yell', 'angry', 'proud', 'surprise', 'smug'],
  army_general: ['calm', 'smug', 'proud', 'laugh', 'surprise', 'angry'], king: ['calm', 'proud', 'laugh', 'smug', 'surprise', 'angry'] };
const EXP0 = ['calm', 'smile', 'surprise', 'worry', 'laugh', 'angry'];
const ARM = { tanker: [.06, .55, -.72], mechanic_old: [.06, .6, -.68], general: [.05, .5, -.76], general_night: [.05, .45, -.78], cook: [.06, .55, -.72] }, ARM0 = [.04, .4, -.8];
const SP = { tanker: 1.0, mechanic_old: 1.0, cook: 1.05, admiral_uk: .95, admiral_de: .95 };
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
