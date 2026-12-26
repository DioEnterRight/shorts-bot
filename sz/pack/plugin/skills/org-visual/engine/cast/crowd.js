// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/crowd.js: a crowd of figures of the character rig (cast/figure.js): places N figures as a column, a line or a loose group and animates them as a pure function of time:
// march in step, halt and stand at attention, stand at ease, mill around; with costume variants and simple carried props (pike, musket, rifle, flag, drum). For armies, crews and town crowds.
// Export: make(ctx, o) → { figs, group, update(t), state(i, t), dist(t), react(e) }, demo(ctx). 1.2: crowd reactions, off by default (o.reacts / react(e); see make):
//   flinch, duck, jump, lean (to a hit), gasp (a surprise: hands to the chest, head back), cheer (arms up, a bounce, a laughing face), each figure 1–3 frames late,
//   e.g. crowd.react({ at: tHit, kind: ['flinch', 'jump', 'lean'], near: [x, y, z] }) or crowd.react({ at: L.T(12), kind: ['cheer', 'gasp'] }).
//   A laughing crowd: laugh is a gesture (cast/acting.js laugh), not a reaction kind; draw the figures yourself instead of update(t), each with its own time offset:
//   for (const f of crowd.figs) { let S = crowd.state(f.i, t); if (t > tLaugh) S = A.over(S, A.laugh(t + f.i * .13, { belly: f.i % 2 === 0, k: Math.min(1, (t - tLaugh) / .3) })); f.p.draw(S, { t }); }
//   (A = cast/acting.js; carried props follow only in update(t), so a crowd with pikes, rifles or flags cheers instead).
//   figs[i] = { i, def, p (rig puppet), G, post (formation slot, Vector3), carry }; group = THREE.Group of the props (added to the scene); state(i, t) = the rig state S of figure i.
// Options o:
//   n (12) · defs: def | [def …] | (i) => def (use vary(key, i) of cast/costumes_military.js so rank-and-file do not look cloned)
//   layout: 'column' (files across, ranks behind; default) | 'line' (one rank) | 'group' (loose cluster, sunflower spacing) · files (3) · gap [across, behind] m ([1.0, 1.25])
//   origin [x, y, z] (front centre of the formation, on the ground) · yaw (direction the formation faces and marches; 0 = +X, + toward +Z, as the rig)
//   plan [[t0, mode], …]: modes 'march' | 'attention' | 'ease' | 'mill' (or mode: 'attention' for one mode all the time); changes blend over o.blend s (.5)
//   speed (1.2 m/s while marching) · stride (1.3 m per two steps, all in step) · spread (1.7: how far the posts move apart when milling) · area (.7 m: wander radius round each mill post)
//   carry (i, def) → null | 'pike' | 'musket' | 'rifle' | 'flag' | 'drum' · flag { field, edge, emblem: 'sun' | 'cross' | 'stripe' | null } · seed
// Modes: march = walk along the yaw direction, everyone on the same foot (one shared distance) · attention = heels together, arms straight down, chin up, breathing only
//   · ease = feet apart, hands behind the back, small weight shifts and head turns · mill = the group spreads out, each figure walks to a new spot every 5–8 s, stops, looks around.
// Ground is flat at origin y. Props: a pike or flag stands upright in the right fist; a musket / rifle lies on the left shoulder, butt in the left fist; a drum hangs at the left hip
//   and both fists beat on it (2 beats per second). Materials from kit/mat.js; the flag cloth waves as a function of t.
// Demo (?m=cast/crowd, studio): a column of 12 of the old army (two drummers and an officer in front, a flag, pikemen) marches toward +Z 0–7 s, halts at attention 7–10 s, mills around 10–16 s.
//   Sheet stills: t = 1.5, 4.5 (march, 3/4 front), 8.5 (attention, front), 12, 15 (mill, from above).
import * as THREE from 'three';
import * as R6 from './figure.js';
import * as M from '../kit/mat.js';
import { react as reactS } from './acting.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u, ss = (x) => R6.sst(0, 1, x);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wrapA = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = V(0, 1, 0);
const REST = { a: [.07, .17, -1.05] };

// make every state carry the same keys, so blends between modes never pop at the end
function norm(S) {
  const F = V(Math.cos(S.yaw), 0, Math.sin(S.yaw)), Lv = V().crossVectors(Y, F), feet = {};
  for (const [k, sg] of [['L', 1], ['R', -1]]) { const f = (S.feet && S.feet[k]) || {}; feet[k] = { p: f.p ? f.p.clone() : S.pos.clone().addScaledVector(Lv, sg * .12), yaw: f.yaw ?? S.yaw - sg * .24, pitch: f.pitch ?? 0, lift: f.lift ?? 0 }; }
  return { ...S, crouch: S.crouch ?? .972, bob: S.bob ?? 0, lean: S.lean ?? 0, roll: S.roll ?? 0, twist: S.twist ?? 0, hipOff: S.hipOff || [0, 0], head: { yaw: 0, pitch: 0, tilt: 0, ...(S.head || {}) }, feet, hands: S.hands || { L: REST, R: REST } };
}
function blendS(A, B, u) {
  if (u <= 0) return A; if (u >= 1) return B;
  const B2 = { ...B, yaw: A.yaw + wrapA(B.yaw - A.yaw), feet: { L: { ...B.feet.L, yaw: A.feet.L.yaw + wrapA(B.feet.L.yaw - A.feet.L.yaw) }, R: { ...B.feet.R, yaw: A.feet.R.yaw + wrapA(B.feet.R.yaw - A.feet.R.yaw) } } };
  const { hands: hA, ...a } = A, { hands: hB, ...b } = B2, S = R6.mixS(a, b, u);
  S.hands = { L: { mix: [hA.L || REST, hB.L || REST, u] }, R: { mix: [hA.R || REST, hB.R || REST, u] } }; return S;
}
function attention(G, pos, yaw, t, sd) {
  const S = R6.stand(G, pos, yaw, t, { seed: sd, stagger: 0 }), F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V().crossVectors(Y, F);
  for (const [k, sg] of [['L', 1], ['R', -1]]) S.feet[k] = { p: pos.clone().addScaledVector(Lv, sg * (G.hipW + .02)), yaw: yaw - sg * .35 };
  return { ...S, lean: 0, roll: 0, hipOff: [0, 0], bob: S.bob * .4, head: { yaw: 0, pitch: -.05, tilt: 0 }, hands: { L: { a: [.0, .09, -1.08], kind: 'fist' }, R: { a: [.0, .09, -1.08], kind: 'fist' } } };
}
function ease(G, pos, yaw, t, sd) {
  const S = R6.stand(G, pos, yaw, t, { seed: sd, stagger: .02 }), F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V().crossVectors(Y, F);
  for (const [k, sg] of [['L', 1], ['R', -1]]) S.feet[k] = { p: pos.clone().addScaledVector(Lv, sg * (G.hipW + .1)) };
  const look = Math.sin(t * .45 + sd * 2.1) * .5 * ss(clamp(Math.sin(t * .3 + sd) * 2));
  return { ...S, head: { ...S.head, yaw: look }, hands: { L: { chest: [-.2, .07, -.5], kind: 'fist' }, R: { chest: [-.2, .07, -.5], kind: 'fist' } } };
}

export function make(ctx, o = {}) {
  const n = o.n ?? 12, files = Math.max(1, o.files ?? 3), gap = o.gap || [1.0, 1.25], yaw = o.yaw ?? 0, org = V(...(o.origin || [0, 0, 0])), F = V(Math.cos(yaw), 0, Math.sin(yaw)), Lv = V().crossVectors(Y, F);
  const plan = (o.plan || [[0, o.mode || 'attention']]).map(([t, m]) => ({ t, m })).sort((a, b) => a.t - b.t), speed = o.speed ?? 1.2, stride = o.stride ?? 1.3, seed = o.seed ?? 1, BL = o.blend ?? .5;
  const spread = o.spread ?? 1.7, area = o.area ?? .7, layout = o.layout || 'column';
  const defOf = typeof o.defs === 'function' ? o.defs : i => Array.isArray(o.defs) ? o.defs[i % o.defs.length] : o.defs;
  const slot = i => { if (layout === 'group') { const r = .62 * Math.sqrt(i + .5) * gap[0], a = i * 2.39996 + seed; return [Math.sin(a) * r, Math.cos(a) * r + .62 * Math.sqrt(n) * gap[0]]; }
    const nf = layout === 'line' ? n : files, j = layout === 'line' ? i : i % files, r = layout === 'line' ? 0 : Math.floor(i / files); return [(j - (nf - 1) / 2) * gap[0], r * gap[1]]; };
  const group = new THREE.Group(); group.name = 'crowdProps'; ctx.scene.add(group);
  const figs = Array.from({ length: n }, (_, i) => { const def = defOf(i), p = R6.make(ctx, def), [ac, bh] = slot(i), post = org.clone().addScaledVector(Lv, ac).addScaledVector(F, -bh);
    return { i, def, p, G: p.G, post, carry: o.carry ? o.carry(i, def) : null, sd: 1 + i * 1.7 + seed, prop: null }; });
  const mid = figs.reduce((a, f) => a.add(f.post), V()).multiplyScalar(1 / n);
  // distance marched until t (all march segments)
  const dist = t => { let d = 0; plan.forEach((s, k) => { if (s.m !== 'march') return; const t1 = k + 1 < plan.length ? plan[k + 1].t : Infinity; d += speed * clamp(t - s.t, 0, t1 - s.t); }); return d; };
  const segAt = t => { let k = 0; while (k + 1 < plan.length && t >= plan[k + 1].t) k++; return k; };
  // mill: slices of 5–8 s; in slice k the figure stands at P_k, then walks to P_k+1 and stands there looking round
  function mill(f, t, tm, base) {
    const G = f.G, L = 5 + 3 * hash(f.i * 3.1 + seed), k = Math.max(0, Math.floor((t - tm) / L)), tk = tm + k * L, home = mid.clone().addScaledVector(base.clone().sub(mid), spread);
    const P = j => { if (j === 0) return base.clone(); const a = hash(j * 9.7 + f.i * 3.3 + seed) * TAU, r = area * Math.sqrt(hash(j * 5.1 + f.i * 7.7 + seed)); return home.clone().add(V(Math.cos(a) * r, 0, Math.sin(a) * r)); };
    const A = P(k), B = P(k + 1), d = B.clone().sub(A), D = Math.max(.05, d.length()), w0 = tk + .4 + 1.2 * hash(k * 2.3 + f.i), vel = .85, dur = D / vel, yawAB = Math.atan2(d.z, d.x);
    const yawAt = j => { if (j === 0) return yaw; const q = P(j).sub(P(j - 1)); return Math.atan2(q.z, q.x); };
    const look = Math.sin(t * .6 + f.sd * 2) * .55, standAt = (pos, yw) => { const S = R6.stand(G, pos, yw, t, { seed: f.sd }); S.head = { ...S.head, yaw: look }; S.hands = { L: REST, R: REST }; return norm(S); };
    const walkS = s => norm(R6.walk(G, q => A.clone().addScaledVector(d, clamp(q / D, -.2, 1.2)), s, { stride: 1.0, amp: .8 }));
    if (t < w0) return standAt(A, yawAt(k));
    if (t < w0 + dur) { const s = (t - w0) * vel, W = walkS(s); return t < w0 + .3 ? blendS(standAt(A, yawAt(k)), W, ss((t - w0) / .3)) : W; }
    const S = standAt(B, yawAB); return t < w0 + dur + .4 ? blendS(walkS(D), S, ss((t - w0 - dur) / .4)) : S;
  }
  function modeState(f, m, t, tStart) {
    const d = dist(t), pos = f.post.clone().addScaledVector(F, d);
    if (m === 'march') return norm(R6.walk(f.G, q => f.post.clone().addScaledVector(F, q), d, { stride, amp: 1 }));
    if (m === 'ease') return norm(ease(f.G, pos, yaw, t, f.sd));
    if (m === 'mill') return mill(f, t, tStart, f.post.clone().addScaledVector(F, dist(tStart)));
    return norm(attention(f.G, pos, yaw, t, f.sd));
  }
  // carried props: hand targets layered over the body state
  function carryHands(f, S, t) {
    const c = f.carry; if (!c) return S; const H = { ...S.hands };
    if (c === 'pike' || c === 'flag') H.R = { chest: [.2, .2, -.3], kind: 'fist', poleB: [-.3, 1, -.3] };
    else if (c === 'musket' || c === 'rifle') H.L = { chest: [.1, .19, -.42], kind: 'fist' };
    else if (c === 'drum') { const J = R6.solve(f.G, { ...S, hands: {} }), top = drumAt(f, J).top, beat = t * 2 * TAU;
      for (const [k, sg, ph] of [['L', 1, 0], ['R', -1, Math.PI]]) H[k] = { grip: top.clone().addScaledVector(J.Lc, sg * .07).addScaledVector(J.Tup, .1 + .08 * Math.max(0, Math.sin(beat + ph))).addScaledVector(J.Fc, -.04), kind: 'fist' }; }
    return { ...S, hands: H };
  }
  const drumAt = (f, J) => { const ax = J.Tup.clone().multiplyScalar(.9).addScaledVector(J.Fc, .35).normalize(), cen = J.P.clone().addScaledVector(J.Fc, f.G.BW * (f.def.bodyW || 1) * .9 + .17).addScaledVector(J.Lc, .1).addScaledVector(J.Tup, .04);
    return { cen, ax, top: cen.clone().addScaledVector(ax, .16) }; };
  // prop meshes
  const wood = M.matte('#8a5a34', .7), steelM = M.steel(.45), darkW = M.matte('#5a3420', .6);
  const flagTex = (() => { const fl = o.flag || {}, cv = document.createElement('canvas'); cv.width = 256; cv.height = 168; const g = cv.getContext('2d');
    g.fillStyle = fl.field || '#f4efe2'; g.fillRect(0, 0, 256, 168); g.strokeStyle = fl.edge || '#d8a93a'; g.lineWidth = 14; g.strokeRect(10, 10, 236, 148);
    const em = fl.emblem === undefined ? 'sun' : fl.emblem; g.fillStyle = fl.edge || '#d8a93a';
    if (em === 'sun') { g.beginPath(); g.arc(128, 84, 26, 0, TAU); g.fill(); g.strokeStyle = fl.edge || '#d8a93a'; g.lineWidth = 6; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.beginPath(); g.moveTo(128 + Math.cos(a) * 34, 84 + Math.sin(a) * 34); g.lineTo(128 + Math.cos(a) * 52, 84 + Math.sin(a) * 52); g.stroke(); } }
    else if (em === 'cross') { g.fillRect(112, 18, 32, 132); g.fillRect(24, 68, 208, 32); } else if (em === 'stripe') g.fillRect(18, 64, 220, 40);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
  const flagMat = new THREE.MeshStandardMaterial({ map: flagTex, roughness: .9, side: THREE.DoubleSide });
  for (const f of figs) { const c = f.carry; if (!c) continue; const g = new THREE.Group(); group.add(g); f.prop = { g, kind: c };
    if (c === 'pike' || c === 'flag') { const L = c === 'pike' ? 3.6 : 3.0, pole = new THREE.Mesh(new THREE.CylinderGeometry(.018, .022, L, 10), wood); pole.position.y = L / 2; g.add(pole);
      if (c === 'pike') { const head = new THREE.Mesh(new THREE.ConeGeometry(.035, .28, 8), steelM); head.position.y = L + .12; g.add(head); }
      else { const knob = new THREE.Mesh(new THREE.SphereGeometry(.04, 12, 8), M.matte('#d8a93a', .4)); knob.position.y = L + .02; g.add(knob);
        const cl = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .66, 14, 1), flagMat); cl.geometry.translate(.5, 0, 0); cl.position.y = L - .4; g.add(cl); f.prop.cloth = cl; f.prop.base = cl.geometry.attributes.position.array.slice(); }
      f.prop.len = L; }
    else if (c === 'musket' || c === 'rifle') { const L = c === 'musket' ? 1.5 : 1.15, st = new THREE.Mesh(new THREE.BoxGeometry(.05, L * .55, .035), c === 'musket' ? wood : darkW); st.position.y = L * .27; g.add(st);
      const br = new THREE.Mesh(new THREE.CylinderGeometry(.011, .011, L * .6, 8), steelM); br.position.set(.012, L * .68, 0); g.add(br); }
    else if (c === 'drum') { const body = new THREE.Mesh(new THREE.CylinderGeometry(.17, .17, .3, 24), M.matte('#2f52a8', .6)); g.add(body);
      for (const y of [-.15, .15]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(.172, .018, 6, 24), M.matte('#c8352b', .6)); rim.rotation.x = Math.PI / 2; rim.position.y = y; g.add(rim); }
      const skin = new THREE.Mesh(new THREE.CircleGeometry(.16, 24), M.matte('#efe8d6', .8)); skin.rotation.x = -Math.PI / 2; skin.position.y = .152; g.add(skin);
      f.prop.sticks = ['L', 'R'].map(() => { const s = new THREE.Mesh(new THREE.CylinderGeometry(.008, .008, .34, 6), M.matte('#c9a26a', .6)); group.add(s); return s; }); } }
  const placeProp = (f, t) => { const P = f.prop; if (!P) return; const J = f.p.J, g = P.g;
    if (P.kind === 'pike' || P.kind === 'flag') { const pa = f.p.palm('R'), up = V(0, 1, 0).addScaledVector(J.Fc, .04).normalize(); g.quaternion.setFromUnitVectors(Y, up); g.position.copy(pa).addScaledVector(up, -Math.max(.2, pa.y - .06));
      if (P.cloth) { const pos = P.cloth.geometry.attributes.position, b = P.base; for (let i = 0; i < pos.count; i++) { const x = b[i * 3]; pos.array[i * 3 + 2] = Math.sin(t * 4.2 - x * 5.5 + f.sd) * .09 * x; pos.array[i * 3] = x * (1 - .04 * x * (1 + Math.sin(t * 2.1 + f.sd))); } pos.needsUpdate = true; P.cloth.geometry.computeVertexNormals();
        P.cloth.rotation.y = Math.PI - Math.atan2(J.F.z, J.F.x) - .45; } }
    else if (P.kind === 'musket' || P.kind === 'rifle') { const pa = f.p.palm('L'), dir = J.Tup.clone().multiplyScalar(.85).addScaledVector(J.Fc, -.45).addScaledVector(J.Lc, .12).normalize(); g.quaternion.setFromUnitVectors(Y, dir); g.position.copy(pa).addScaledVector(dir, -.14); }
    else if (P.kind === 'drum') { const D = drumAt(f, J); g.position.copy(D.cen); g.quaternion.setFromUnitVectors(Y, D.ax);
      P.sticks.forEach((s, j) => { const pa = f.p.palm(j ? 'R' : 'L'), tip = D.top.clone().addScaledVector(J.Lc, (j ? -1 : 1) * .03), dv = tip.clone().sub(pa), L = dv.length() || 1; s.position.copy(pa).addScaledVector(dv, .5); s.quaternion.setFromUnitVectors(Y, dv.normalize()); s.scale.y = L / .34; }); } };
  const state = (i, t) => { const f = figs[i], k = segAt(t), s = plan[k]; let S = modeState(f, s.m, t, s.t);
    if (k > 0 && t - s.t < BL && plan[k - 1].m !== s.m) S = blendS(modeState(f, plan[k - 1].m, t, plan[k - 1].t), S, ss((t - s.t) / BL));
    S = carryHands(f, S, t);
    for (const e of reacts) if (t >= e.at) { const kinds = Array.isArray(e.kind) ? e.kind : [e.kind || 'flinch'], kd = kinds[(f.i + Math.floor(hash(f.i * 4.3 + seed) * kinds.length)) % kinds.length];
      const near = e.near ? clamp(1 - f.post.distanceTo(V(...e.near)) / (e.radius || 12), .25, 1) : 1;
      S = reactS(S, kd, t, e.at + (1 + Math.floor(hash(f.i * 2.7 + e.at + seed) * (e.spread ?? 3))) / 30, { k: near * (e.k ?? 1) }); }
    return S; };
  // 1.2: reactions (off unless asked): o.reacts = [{ at, kind, spread, k, near, radius }] or crowd.react({ … }) after make. Each figure reacts 1–spread frames late (spread 3),
  //   kind = 'flinch' | 'gasp' | 'cheer' | 'duck' | 'jump' | 'lean' or a list (each figure takes one, so the crowd does not move as one); near [x, y, z] = the impact point:
  //   figures farther than radius (12 m) react at a quarter strength. Same reactions as cast/acting.js → react.
  const reacts = (o.reacts || []).slice();
  return { figs, group, dist, state, react(e) { reacts.push(e); return this; },
    update(t, E) { for (const f of figs) { const S = state(f.i, t), ex = typeof E === 'function' ? E(f, t) : null; f.p.draw({ ...S, ...(ex ? { E: ex } : {}) }, { t }); placeProp(f, t); } } };
}

export async function demo(ctx) {
  const { vary } = await import('./costumes_military.js'), { exOf } = await import('./costumes.js');
  await (await import('../world/studio.js')).build(ctx, { size: 4, color: '#cdc4b8' });
  // 3 files × 4 ranks: drummer, officer, drummer · pikeman, flag, pikeman · six pikemen
  const defs = i => i === 1 ? vary('army_officer') : i === 0 || i === 2 ? vary('drummer', i ? 3 : 0) : vary('pikeman', i);
  const C = make(ctx, { n: 12, files: 3, defs, origin: [0, 0, -4], yaw: Math.PI / 2, plan: [[0, 'march'], [7, 'attention'], [10, 'mill']], carry: i => i === 0 || i === 2 ? 'drum' : i === 1 ? null : i === 4 ? 'flag' : 'pike', seed: 3 });
  const face = (f, t) => R6.expr({ ...exOf(f.def, 'calm', R6.EX), blink: R6.blink(t, f.sd) });
  // cameras follow the front rank (z = −4 + distance marched): 3/4 front while marching, straight front at attention, from above while milling
  const cam = t => { const fz = -4 + C.dist(t); return t < 7 ? [[6.5, 2.3, fz + 7.5], [0, 1.15, fz - 1.6], 34] : t < 10 ? [[0, 1.75, fz + 9.5], [0, 1.3, fz - 1.9], 30] : [[2.2, 8.2, fz + 9.5], [0, .3, fz - 2.1], 38]; };
  return { dur: 16, update(t) { ctx.setCam(...cam(t)); ctx.setFocus(12, { max: 0 }); C.update(t, face); } };
}
