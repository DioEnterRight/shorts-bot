// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// film.js: EXAMPLE EPISODE "golden-spike" (pack 1.2): the last spike of the first transcontinental railroad, 1869, in 17.4 s, picture only (no voice, no music;
// the timeline is an estimated one, timeline.json). Start your own film from it: node tools/new-episode.mjs my-film --example golden-spike
// What it shows, with the rules of the 1.2 guides (org-visual/references):
//   · one continuous camera with a focus track (camera.md §3b, §7), keys on word times T(i), the camera lands 0.2 s before the hit and shakes for 2 frames;
//   · a blow with a tool in five phases (A.strike with the hero hammer drawn 1.35× its size), the boss reaches his stance with A.stepInto, walks start without a jump;
//   · everyone reacts to the hit 1–3 frames late and differently (A.react, the crowd with crowd.react); props near the hit hop (GS.hop), the rail jolts, sparks and puffs;
//   · a low sun from the right behind the action (state promontory_low), the desert place from the library (sets/desert_range_kit.js, promontory.js), library locomotives;
//   · subjects(t) and contacts(t) in the api, so tools/framecheck.mjs checks framing per word, hand ↔ handle, hammer ↔ rail and sliding feet without a render.
// Checks it passes: node tools/framecheck.mjs episodes/<slug>/index.html · node tools/render.mjs episodes/<slug>/index.html --q "s=.5" --camcheck
// Own modules of this episode: plan.js (stage positions, camera keys), sets/promontory.js + promontory_flora.js, props/golden_spike.js (spike, silver hammer, telegraph desk
// and wire), cast/costumes_ep.js (boss, rival), cast/acting_ep.js (tapKey). Everything else comes from the engine.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { exOf } from './cast/costumes.js';
import { CAST_CIVIL as CV } from './cast/costumes_civil.js';
import * as CR from './cast/crowd.js';
import { BOSS, RIVAL } from './cast/costumes_ep.js';
import { tapKey } from './cast/acting_ep.js';
import { P, keys } from './plan.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const T = L.T, T1 = L.T1;
const FD = L.DUR;   // timeline.json has "film_dur" (1.2): the film runs past the last word to the end of the cheer

export async function build(ctx) {
  ctx.setRange(.1, 4000);
  const PR = await import('./sets/promontory.js'); PR.registerStates();
  // low sun (about 28° above the horizon) from the right and behind the action: long shadows toward the camera, lit and shaded sides (light-and-grade.md §1)
  if (!L.STATES.promontory_low) L.STATES.promontory_low = { ...L.STATES.promontory_day, sun: V(.80, .47, -.37).normalize(), col: [1.0, .86, .66], I: 4.6, env: .78, label: 'Promontory, late afternoon: low warm sun from the right behind the action' };
  const W = await PR.build(ctx);
  const SK = await ctx.optional('world/skies'), sky = SK && SK.build ? await SK.build(ctx, { preset: 'desert_day', backdrop: true, center: [0, -8] }) : null;
  ctx.setState('promontory_low', false, true); if (sky) { sky.set('desert_day'); sky.bake('promontory_low'); }
  W.fitShadow(0, 0, 16);
  const track = W.group.getObjectByName('demo_track');
  const CP = await (await import('./props/loco.js')).build(ctx, { parent: ctx.scene }); CP.group.position.set(P.cpPilot - CP.dims.front, L.RAIL_TOP, 0);
  const UP = await (await import('./props/old_loco.js')).build(ctx, {});
  const upPath = s => ({ p: V(-s, L.RAIL_TOP, 0), dir: V(-1, 0, 0) });
  // ── stage: contact point on the rail, the boss on the tie, the turned telegraph desk ──
  const C = V(-.2, L.RAIL_TOP, .7525), Fs = V(.95, 0, -.31).normalize(), yawS = Math.atan2(Fs.z, Fs.x), B2 = C.clone().addScaledVector(Fs, -.93); B2.y = .15;
  const opSeat = V(-2.5, 0, 2.3), deskYaw = Math.PI - Math.atan2(.8, .6), opYaw = Math.atan2(.8, .6), deskC = opSeat.clone().sub(V(-.6 * .55, 0, -.8 * .55));
  const lineAt = x => { const a = W.tops.find(q => q[1].x <= x && q[1].x > x - 30)[1], b = W.tops.find(q => q[1].x > x)[1], u = (x - a.x) / (b.x - a.x); return V(x, a.y + (b.y - a.y) * u - 1.1 * 4 * u * (1 - u), a.z); };
  const GS = await (await import('./props/golden_spike.js')).build(ctx, { table: [deskC.x, deskC.z], deskYaw, pole: [-3.75, 3.55], lineTop: lineAt(-3.75), stake: [-.35, .02, 1.6], via: [[-1.0, .02, 2.05], [-1.7, .02, 2.45]] });
  const HS = 1.35, OFF = .32 * HS;   // the hero hammer drawn 1.35× its real size, so it reads on a phone against sand and sky (camera.md §6)
  const hamW = new THREE.Group(); ctx.scene.add(hamW); GS.group.remove(GS.hammer); hamW.add(GS.hammer); GS.hammer.scale.setScalar(HS); GS.hammer.position.set(0, -OFF, 0);
  const HD = GS.hammer.userData, clipW = () => hamW.localToWorld(HD.clip.clone().multiplyScalar(HS).add(V(0, -OFF, 0)));
  const FX = await import('./props/war_fx.js');
  const imp = FX.impact(ctx, null, { sparks: 22 });
  const tHit = Math.round((T(39) + .01) * 30) / 30;
  const puff = FX.puffs(ctx, null, [{ t0: tHit + 1 / 30, pos: [C.x - .05, .06, C.z + .14], r: .2, life: .8, seed: 3 }, { t0: tHit + 2 / 30, pos: [C.x + .2, .05, C.z + .3], r: .14, life: .7, seed: 5 }, { t0: tHit + 1 / 30, pos: [C.x - .25, .05, C.z - .2], r: .12, life: .6, seed: 9 }]);
  // ── cast ──
  const boss = R6.make(ctx, BOSS), aide = R6.make(ctx, CV.gent_flatcap), op = R6.make(ctx, CV.cashier), rival = R6.make(ctx, RIVAL);
  const engL = R6.make(ctx, CV.driver_quiet), engR = R6.make(ctx, CV.fireman_rival);
  const crowdDefs = [CV.worker_big, CV.lady_flowers, CV.worker_small, CV.gent_flatcap, CV.driver_quiet, CV.worker_big, CV.worker_small, CV.lady_flowers, CV.worker_small, CV.worker_big];
  const crowd = CR.make(ctx, { n: 10, defs: i => crowdDefs[i], layout: 'group', origin: [-.2, 0, -3.3], yaw: Math.PI / 2, gap: [1.15, 1.05], plan: [[0, 'ease']], seed: 4 });
  const sideDefs = [CV.worker_big, CV.lady_flowers, CV.worker_small];
  const side = [[-4.9, 1.8], [-5.6, 2.9], [-4.7, 4.1]].map(([x, z], i) => ({ p: R6.make(ctx, sideDefs[i]), pos: [x, 0, z], def: sideDefs[i] }));
  const ex = (def, ks, seed) => R6.exprTrack(ks.map(([t, n, d]) => [t, typeof n === 'string' ? exOf(def, n, R6.EX) : n, d ?? .2]), seed);
  const effort = { ...exOf(BOSS, 'effort', R6.EX), teeth: 1, mopen: .35, squint: .6 };
  const exBoss = ex(BOSS, [[0, 'calm'], [T(21), 'smug'], [T(31), 'proud'], [8.75, 'think'], [9.1, 'effort'], [10.2, 'strain'], [tHit - .1, effort, .06], [tHit + .1, 'surprise', .08], [tHit + .5, 'puff'], [tHit + 1.0, 'gulp'], [T(41), 'deadpan'], [T(52), 'smug'], [T(55), 'proud']], 11);
  const exAide = ex(CV.gent_flatcap, [[0, 'proud'], [T(20), 'smile'], [T(32), 'worry'], [tHit + .4, 'gulp'], [T(41), 'worry'], [T(52) + .2, 'smile']], 12);
  const exOp = ex(CV.cashier, [[0, 'calm'], [T(8), 'think'], [T(32), 'worry'], [tHit + .45, 'surprise'], [T(40), 'deadpan'], [T(46) + .1, 'smug']], 13);
  const exRival = ex(RIVAL, [[0, 'smug'], [T(32), 'calm'], [tHit + .45, 'grin'], [T(52), 'laugh']], 14);
  const exEng = def => ex(def, [[0, 'smile'], [tHit + .5, 'surprise'], [T(52), 'grin']], 15);
  const exL = exEng(CV.driver_quiet), exR = exEng(CV.fireman_rival);
  const exCrowd = (def, i) => ex(def, [[0, i % 3 ? 'calm' : 'smile'], [T(32) + i * .03, 'worry'], [tHit + .5 + i * .03, 'surprise'], [T(52) + i * .05, i % 2 ? 'laugh' : 'grin']], 20 + i);
  const crowdEx = crowd.figs.map(f => exCrowd(f.def, f.i)), sideEx = side.map((s, i) => exCrowd(s.def, i + 3));
  const KINDS = ['flinch', 'duck', 'lean', 'jump'];
  // ── blocking ──
  const B0 = V(...P.boss0), B1 = V(...P.boss1), yaw1 = Math.atan2(.05, 1.05);
  const tw0 = T(14), tw1 = T(23) - .3, ts0 = T(26), ts1 = 8.1;   // the boss reaches the tie at 8.1 s, steps into his stance until 8.7 s, the strike starts at 8.75 s
  const line = (a, b) => s => { const d = b.clone().sub(a), l = d.length(), q = a.clone().addScaledVector(d, Math.min(s, l) / l); return q.toArray(); };
  const walkTo = (G, a, b, t, t0, t1, yawEnd, o = {}) => {   // walk, then step into the stance one foot at a time (A.stepInto, 0.6 s): the feet never slide
    const l = b.clone().sub(a).length(), wk = q => R6.walk(G, line(a, b), Math.max(.001, l * q * .999), { stride: .78, ...o }), at = o.at || b.toArray();
    const end = o.end || (tt => A.stance(G, at, yawEnd, tt, { footY: o.footY }));
    const st0 = tt => o.start ? o.start(tt) : R6.stand(G, a.toArray(), Math.atan2(b.z - a.z, b.x - a.x), tt, { seed: o.seed || 1 });
    if (t < t0 - .4) return st0(t);
    if (t < t0) return A.stepInto(G, st0(t0 - .4), null, null, (t - t0 + .4) / .4, { to: wk(0) });   // the walk starts without a jump: the feet step into its first pose
    if (t < t1) return wk(seg(t, t0, t1));
    if (t < t1 + .6) return A.stepInto(G, wk(1), at, yawEnd, (t - t1) / .6, { footY: o.footY, to: end(t1 + .6) });
    return end(t);
  };
  const A0 = V(...P.aide0), A1 = V(.2, 0, .1), A2 = V(.9, 0, .2), hand = A.handoff(B1, A0), yawA0 = Math.atan2(4.2 - 2.15, -3.2 + .55), yawA1 = Math.atan2(B1.z - A0.z, B1.x - A0.x) + 2 * Math.PI;
  const yawAw = Math.atan2(B2.z - A1.z, B2.x - A1.x);
  const tg0 = T(23) - .25, tg1 = T(23) + .85;
  const K = { a: 8.75, top: 9.6, act: tHit - 5 / 30, hit: tHit, reb: tHit + 5 / 30, set: tHit + .62, raise: T(55), pump: T(57) };
  const SO = { yaw: yawS, C: C.toArray(), thHit: 115, head: HD.head.y * HS, half: .12 * HS, lo: HD.gripR.y * HS };
  const taps = [T(44) + .12, T(44) + .29, T(44) + .46, T(44) + .74];
  const HAT = [.26, .24, -.4], clink = V(0, 1.85, -1.6);
  const standB = t => { const S = A.stance(boss.G, B2.toArray(), yawS, t, { footY: .15 }); return S; };
  // ── camera: keys K0–K4 of plan.js (0–6 s), then the keys of the strike and the payoff; one spline ──
  const k1 = keys(T, T1, FD).slice(0, 5);
  const camK = [...k1,
    [T(32),       4.9, 1.05, 3.4,   -.85, .55, 1.15,  48],      // the boss three-quarter front, aide left, spike and rail right
    [tHit - .2,   4.5, 1.30, 2.95,  -.8, .55, 1.05,   47, 1],    // push-in + rise with the wind-up, lands softly 0.2 s before the hit
    [T(43),        .6, 1.35, 4.6,   -2.5, .95, 2.3,   46],       // to the operator, from the front (his desk is turned to the camera side)
    [T(47),        .3, 1.30, 4.3,   -2.45, .95, 2.4,  45],       // slow push on his hand and the key while he taps "done"
    [T(53),        .2, 1.75, 8.2,   -1.45, 1.05, 1.6, 47],
    [FD,           .9, 1.45, 6.6,   -.75, .95, 1.2,  44]];
  const cam = spline(camK, true);
  const camAt = t => { const c = cam(t), a = t - tHit; if (a >= 0 && a < 2 / 30) { const s = a < 1 / 30 ? 1 : -1; c[1] += .012 * s; c[0] += .006 * s; } return c; };
  let bossHead = V(-3.2, 1.45, 4.6), opHead = V(-2.5, 1.2, 2.3);
  const FT = focusTrack([
    [0, () => clipW()],
    [T(8), [1.5, 5.5, -11], { pull: .6 }],
    [T(11), [0, 1.2, -.5], { look: 'wide', pull: .5 }],
    [T(17), GS.spike.toArray(), { look: 'close', pull: .6 }],
    [T(21), () => bossHead, { pull: .5 }],
    [tHit - .3, C.toArray(), { look: 'close', pull: .25 }],
    [tHit + .1, () => bossHead, { pull: .35 }],
    [T(42), () => opHead, { pull: .5 }],
    [T(44), GS.keyKnob.toArray(), { pull: .3, look: 'close' }],
    [T(47), [-1.2, 1.4, -.5], { look: 'wide', pull: .6 }],
    [T(55), () => bossHead, { pull: .6 }],
  ]);
  const hamPlace = (end, dir, Xh) => { const Zh = V().crossVectors(Xh, dir).normalize(); hamW.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xh, dir, Zh)); hamW.position.copy(end).addScaledVector(dir, OFF); };
  const reactS = (S, kind, t, t0) => { const o = A.react(S, kind, t, t0); if (o !== S && o.E) { o._E = o.E; delete o.E; } return o; };   // engine reactions (cast/acting.js), face kept separate for the merge below
  crowd.react({ at: tHit, kind: KINDS, spread: 3, near: C.toArray(), radius: 10 });   // the whole crowd flinches, ducks, leans in or jumps, 1–3 frames late (cast/crowd.js, 1.2)
  const arr = p => p == null ? null : Array.isArray(p) ? p : [p.x, p.y, p.z], plantOf = S => S && S.feet ? { L: S.feet.L && !(S.feet.L.lift > .001) ? arr(S.feet.L.p) : null, R: S.feet.R && !(S.feet.R.lift > .001) ? arr(S.feet.R.p) : null } : null;
  const who = (p, name, key, plant) => ({ name, key, head: p.J && p.J.Hc ? arr(p.J.Hc) : null, feet: p.J && p.J.anL ? [(p.J.anL.x + p.J.anR.x) / 2, 0, (p.J.anL.z + p.J.anR.z) / 2] : null, face: p.J && p.J.F ? arr(p.J.F) : null, plant });
  let plantB = null, swNow = null;
  return {
    dur: FD, camAt, cuts: [], noDof: [], mbMin: t => (t > tHit - .3 && t < tHit + .5) ? 8 : 4,
    // framecheck (tools/framecheck.mjs): who plays the verb of each beat, and the contacts of the strike. Both run update(t) first so the rig joints are current.
    subjects(t) { this.update(t, t); const l2 = T(L.LINE(2)), l3 = T(L.LINE(3));   // line 1: the aide with the wired hammer (then the wide and the spike), line 2: the boss, line 3: the operator, the cheer: the boss
      return [who(aide, 'aide', t < T1(5)), who(boss, 'boss', (t >= l2 && t < l3) || t >= T(52), plantB), who(op, 'operator', t >= l3 && t < T(52))]; },
    contacts(t) { this.update(t, t); const sw = swNow, J = boss.J; if (!sw || !J) return [];
      const hd = new THREE.Line3(sw.end, sw.head), on = p => { const q = V(); hd.closestPointToPoint(p, true, q); return arr(q); };   // a hand may slide along the handle, never off it
      const o = [{ name: 'boss hand R ↔ handle', a: arr(J.paR), b: on(J.paR), max: .01 }]; if (t > K.a + .25) o.push({ name: 'boss hand L ↔ handle', a: arr(J.paL), b: on(J.paL), max: .01 });
      if (sw.impact) o.push({ name: 'hammer face ↔ rail', a: arr(sw.face), b: C.toArray(), max: .005 }); return o; },
    update(ts, tc) {
      const t = tc; place(ctx, camAt(ts));
      UP.set({ s: -P.upPilot, path: upPath, t: ts, smoke: t > T(52) ? 1.8 : .6, fire: .6 });
      W.update(ts); sky && sky.update(ts);
      if (track) track.position.y = (t >= tHit && t < tHit + 2 / 30) ? -.012 : 0;   // rail jolt (2 frames)
      GS.hop(t, tHit);
      // ── aide: holds the wired hammer, hands it over, then steps behind the spike so he stays in frame and never covers the boss ──
      let SA;
      if (t < tg0) { SA = R6.stand(aide.G, A0.toArray(), yawA0 + (yawA1 - yawA0) * ss(seg(t, T(20) - .4, T(20) + .2)), t, { seed: 3 }); SA = A.over(SA, A.hold({ side: 'R', at: HAT })); }
      else if (t < ts0 - .5) { SA = R6.stand(aide.G, A0.toArray(), yawA1, t, { seed: 3 }); SA = A.over(SA, A.give(seg(t, tg0, tg1), { to: hand, side: 'R', at: HAT })); }
      else if (t < T(48)) { SA = walkTo(aide.G, A0, A1, t, ts0 - .1, ts0 + .55, yawAw, { seed: 3, stride: .8 }); SA.holds = false; SA = reactS(SA, 'flinch', t, tHit + 1 / 30); }
      else { SA = walkTo(aide.G, A1, A2, t, T(48) + .4, T(48) + 1.3, Math.atan2(B2.z - A2.z, B2.x - A2.x), { seed: 3, stride: .85, start: tt => A.stance(aide.G, A1.toArray(), yawAw, tt) }); SA.holds = false;   // steps aside for the payoff (2 steps)
        if (t > T(52) + .15) SA = A.over(SA, A.armsUp(ss(seg(t, T(52) + .15, T(52) + .5)) * .8)); }
      const eA = exAide(t); aide.draw({ ...SA, E: SA._E ? { ...eA.E, ...SA._E } : eA.E, sq: eA.sq, lookAt: t < T(20) ? [B0.x, 1.4, B0.z] : t < tg1 ? hand.toArray() : t < tHit + .6 ? C.toArray() : bossHead.toArray() }, { t });
      // ── boss ──
      let SB, sw = null; const swingOn = t >= K.a;
      if (t < tw1 + .6) SB = walkTo(boss.G, B0, B1, t, tw0, tw1, yaw1, { seed: 5, end: tt => R6.stand(boss.G, B1.toArray(), yaw1, tt, { seed: 5 }) });
      else if (t < ts0 - .4) { SB = R6.stand(boss.G, B1.toArray(), yaw1, t, { seed: 5 }); SB = A.over(SB, t < tg1 ? A.take(seg(t, tg0, tg1), { to: hand, side: 'R', at: HAT }) : A.hold({ side: 'R', at: HAT })); }
      else if (!swingOn) { SB = walkTo(boss.G, B1, V(B2.x, 0, B2.z), t, ts0, ts1, yawS, { seed: 5, end: standB, at: B2.toArray(), footY: .15, start: tt => A.over(R6.stand(boss.G, B1.toArray(), yaw1, tt, { seed: 5 }), A.hold({ side: 'R', at: HAT })) }); SB = A.over(SB, A.hold({ side: 'R', at: HAT }));
        if (t > T(31) - .05 && t < T(31) + .5) SB = A.over(SB, A.nod(seg(t, T(31) - .05, T(31) + .5), { n: 1, amp: .12 })); }
      if (swingOn) { sw = A.strike(t, K, { ...SO, pos: B2.toArray() }); const St = standB(t); SB = { ...St, ...sw.S, feet: St.feet, pos: St.pos };
        const blend = ss(seg(t, K.a, K.a + .25)); if (blend < 1) SB.hands = { L: { mix: [null, sw.S.hands.L, blend] }, R: sw.S.hands.R }; }
      plantB = plantOf(SB); swNow = sw;
      const eB = exBoss(t);
      const bossLook = t < T(23) ? hand.toArray() : t < T(31) - .1 ? C.toArray() : t < T(31) + .5 ? [0, 1.5, -4] : t < tHit + .3 ? C.toArray() : t < T(44) ? (sw ? sw.head.toArray() : C.toArray()) : t < T(52) ? opHead.toArray() : [1.5, 1.5, 7];
      boss.draw({ ...SB, E: eB.E, sq: (eB.sq ?? 1) * (SB.sq ?? 1), lookAt: bossLook }, { t });
      if (boss.J && boss.J.Hc) bossHead = boss.J.Hc.clone();
      // ── the hammer ──
      if (sw) hamPlace(sw.end, sw.dir, sw.Xh);
      else if (SB.holds) A.inHand(boss, 'R', hamW, SB);
      else A.inHand(aide, 'R', hamW, { ...SA, holds: true });
      GS.hammer.rotation.y = sw ? 0 : Math.PI / 2;
      hamW.visible = true; hamW.updateMatrixWorld(true);
      GS.setWire(clipW());
      imp.set(ts, [{ t0: tHit, pos: C.clone().add(V(0, .04, .02)), k: .38 }], camAt(ts));
      puff.set(ts);
      // ── operator at the turned desk, facing the camera side ──
      let SOp = R6.sit(op.G, GS.seat.clone().setY(0).toArray(), opYaw, .46);
      const hover = ss(seg(t, T(8) - .2, T(8) + .3)), tk = tapKey(t, { key: GS.keyKnob.toArray(), rest: GS.deskW(-.12, .78, .25).toArray(), taps, k: hover });
      SOp = A.over(SOp, tk.S); GS.keyPress(tk.press); SOp = reactS(SOp, 'flinch', t, tHit + 2 / 30);
      if (t > T(40) - .1 && t < T(40) + .7) SOp.head = { ...SOp.head, tilt: .18 * Math.sin(seg(t, T(40) - .1, T(40) + .7) * Math.PI) };
      const eO = exOp(t); op.draw({ ...SOp, E: SOp._E ? { ...eO.E, ...SOp._E } : eO.E, sq: eO.sq, lookAt: t < T(44) - .2 || t > T(47) ? bossHead.toArray() : GS.keyKnob.toArray() }, { t });
      if (op.J && op.J.Hc) opHead = op.J.Hc.clone();
      GS.setPulses(ts, taps);
      GS.glint(ts, camAt(ts), [T(17), T(57)]);
      // ── rival, engineers, crowd: each reacts 1–3 frames after the hit, differently ──
      let SR = A.over(R6.stand(rival.G, P.rival, Math.PI / 2, t, { seed: 8 }), A.hips()); SR = reactS(SR, 'jump', t, tHit + 2 / 30);
      if (t > T(52)) SR = A.over(R6.stand(rival.G, P.rival, Math.PI / 2, t, { seed: 8 }), A.laugh(t, { belly: true, k: ss(seg(t, T(52), T(52) + .3)) }));
      const eR = exRival(t); rival.draw({ ...SR, E: SR._E ? { ...eR.E, ...SR._E } : (SR.E || eR.E), sq: eR.sq, lookAt: t < tHit + .5 ? C.toArray() : bossHead.toArray() }, { t });
      for (const [p, pos, yaw, exf, b, sd, kind, dl] of [[engL, P.engL, 0, exL, GS.bottles[0], 9, 'duck', 3], [engR, P.engR, Math.PI, exR, GS.bottles[1], 10, 'lean', 2]]) {
        let S = R6.stand(p.G, pos, yaw, t, { seed: sd }); const u = seg(t, T(52) + .1, T(52) + 1.7);
        S = A.over(S, t > T(52) + .1 ? A.toast(u, { to: clink, side: 'R' }) : A.hold({ side: 'R' })); S = reactS(S, kind, t, tHit + dl / 30);
        const e = exf(t); p.draw({ ...S, E: S._E ? { ...e.E, ...S._E } : e.E, sq: e.sq, lookAt: t > T(52) ? clink.toArray() : t < tHit + .6 ? C.toArray() : bossHead.toArray() }, { t }); A.inHand(p, 'R', b, S);
      }
      for (const f of crowd.figs) { let S = crowd.state(f.i, t); const d = (f.i * 37 % 10) * .035;
        if (t > T(52) + d) S = A.over(S, A.armsUp(ss(seg(t, T(52) + d, T(52) + d + .35)) * (1 - .25 * Math.max(0, Math.sin((t - T(52)) * 6 + f.i)))));
        const e = crowdEx[f.i](t); f.p.draw({ ...S, E: S.E ? { ...e.E, ...S.E } : e.E, sq: e.sq, lookAt: t < T(21) ? [0, .5, .8] : t < tHit + .6 ? C.toArray() : bossHead.toArray(), hatUp: t > T(52) + .3 && f.i % 4 === 0 ? .5 * Math.sin(Math.min(1, (t - T(52) - .3) / .6) * Math.PI) : 0 }, { t }); }
      side.forEach((s, i) => { let S = R6.stand(s.p.G, s.pos, Math.atan2(-s.pos[2] + 1, -s.pos[0]), t, { seed: 30 + i });
        if (t > T(52) + i * .1) S = A.over(S, A.armsUp(ss(seg(t, T(52) + i * .1, T(52) + i * .1 + .35))));
        S = reactS(S, KINDS[(i + 1) % 4], t, tHit + (1 + i) / 30);
        const e = sideEx[i](t); s.p.draw({ ...S, E: S._E ? { ...e.E, ...S._E } : e.E, sq: e.sq, lookAt: t < T(20) ? [0, .5, .8] : t < tHit + .6 ? C.toArray() : bossHead.toArray() }, { t }); });
      focus(ctx, FT, tc, camAt(tc));
    },
  };
}
