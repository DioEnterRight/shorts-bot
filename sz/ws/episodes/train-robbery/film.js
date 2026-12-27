// film.js: "train-robbery" (Cons & Coins): the 1963 mail train robbery and the board game that undid it, 38.7 s, voice edge-tts (sz/ours/tools/vo_edge.py).
// Two places: the HILL LINE at night (sets/hill_line.js under the 'moon' light state: an English summer valley, embankment, hedges, telegraph poles) and the COUNTRY BARN by day
// (sets/barn.js, the farm hideout). Four shots, two hard cuts (listed in cuts with the reason), one continuous camera inside each shot, a focus track everywhere.
//   S1 0 – T(34)   the signal: the glove over the green lamp, the battery lights the red, the express comes out of the dark and brakes (cocks, brake sparks)
//   S2 T(34) – T(56) the mail coach: a human chain of the gang passes canvas mail sacks down the embankment into a growing pile
//   S3 T(56) – T(87) the farm: the gang carries sacks into the barn; inside they sit bored round a crate, play a board game with real banknotes, one throws notes
//   S4 T(87) – end   they wipe the table and run; "Almost.": the board stays; a constable dusts it and white fingerprints appear; push in on the prints for the punchline
// Own modules: props/heist.js (signal, glove, battery, mail sack, crate table, board game, ketchup, banknotes), cast/costumes_ep.js (GANG, CONSTABLE).
import * as THREE from 'three';
import * as L from './core/layout.js';
import { spline, place, seg, ss, focusTrack, focus } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { exOf } from './cast/costumes.js';
import { GANG, CONSTABLE } from './cast/costumes_ep.js';
import * as HP from './props/heist.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const T = L.T, T1 = L.T1, FD = L.DUR;
const lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));

export async function build(ctx) {
  ctx.setRange(.2, 4000);
  // ── place 1: the hill line at night ──
  const HL = await import('./sets/hill_line.js'); HL.SKY_OF.moonhill = 'moon';
  // moonlight over open summer fields: the pack's 'moon' state is tuned for snow and limestone; on green grass it reads as dusk, so a weaker key and ambient
  if (!L.STATES.moonhill) L.STATES.moonhill = { ...L.STATES.moon, I: 2.6, env: .42, label: 'moonlit summer fields: weak cool key, low ambient, warm lamps' };
  const line = await HL.build(ctx, { state: 'hill' });
  const DR = await (await import('./sets/hill_dress.js')).build(ctx, line), MD = await (await import('./sets/hill_meadow.js')).build(ctx, line);
  line.state('moonhill');
  const LW = (x, y, z) => line.toWorld(x, y, z), GY = (x, z) => line.groundY(x, z);
  const LP = (x, z, dy = 0) => LW(x, GY(x, z) + dy, z);                       // ground point (local x along the track, z across, +Z = camera side)
  const path = s => { const p = line.at(s), d = line.at(s + .5).sub(line.at(s - .5)).normalize(); return { p, dir: d, up: V(0, 1, 0) }; };
  const EX = await (await import('./props/express.js')).build(ctx, { n: 3 });
  // ── the signal (lamps toward -X, the oncoming train) ──
  const SX = 200, SZ = 2.7, SG = HP.signal(ctx); SG.group.position.copy(LP(SX, SZ)); SG.group.rotation.y = -Math.PI / 2; SG.group.scale.setScalar(.84); ctx.scene.add(SG.group);
  SG.group.updateMatrixWorld(true);
  const sgW = v => SG.group.localToWorld(V(...v));
  const greenW = sgW(HP.GREEN), redW = sgW(HP.RED);
  // ── the train: pilot tip x on the line; 10 m/s, brakes on "driver" with 4 m/s² and stops 7 m before the signal ──
  const sStop = SX - 7, a = 4, v0 = 10, tb = T(32) - .1, dBr = v0 * v0 / (2 * a), tStop = tb + v0 / a, sB = sStop - dBr;
  const sTrain = t => t < tb ? sB - v0 * (tb - t) : t < tStop ? sStop - .5 * a * (tStop - t) ** 2 : sStop;
  const vTrain = t => t < tb ? v0 : t < tStop ? a * (tStop - t) : 0;
  EX.set({ s: sStop, path, t: 0 }); EX.group.updateMatrixWorld(true);
  const c0 = new THREE.Box3().setFromObject(EX.coaches[0].group), mailX = (c0.min.x + c0.max.x) / 2 - line.origin.x;   // the mail coach (first coach), its centre x on the line
  // ── lanterns of the lookouts ──
  const LN = await import('./props/lantern.js');
  const lans = [LN.handLantern(ctx, { I: 1.6 }), LN.handLantern(ctx, { I: 1.6 }), LN.handLantern(ctx, { I: 1.4 })]; lans.forEach(l => ctx.scene.add(l.group));
  // ── the mail sacks: 7 in the chain, a pile that grows ──
  const chainN = 5, chainX = mailX + 1.2, chainZ = k => 1.75 + k * 1.15;          // figure k of the chain stands at z = chainZ(k) (k = 0 at the coach door)
  const sacks = Array.from({ length: 7 }, (_, i) => { const s = HP.sack(ctx, i + 1); ctx.scene.add(s.group); return s; });
  const pileN = 9, pile = Array.from({ length: pileN }, (_, i) => { const s = HP.sack(ctx, 20 + i); ctx.scene.add(s.group);
    const r = i < 4 ? 0 : i < 7 ? 1 : 2, j = i < 4 ? i : i < 7 ? i - 4 : i - 7, x = chainX - .9 + j * .55 + r * .27, z = chainZ(chainN) + .7 + (r % 2) * .2;
    s.group.position.copy(LP(x, z, r * .42)); s.group.rotation.set(r ? .5 : .15, i * 1.7, r ? .2 : 0); return s; });
  // ── place 2: the barn by day (shares the sky of the line) ──
  line.sky.set('cumulus_day');
  const BN = await import('./sets/barn.js');
  const barn = await BN.build(ctx, { sky: line.sky });
  barn.group.updateMatrixWorld(true);
  const BW = (x, y, z) => barn.group.localToWorld(V(x, y, z)), BG = (x, z) => BW(x, 0, z).setY(barn.groundY(BW(x, 0, z).x, BW(x, 0, z).z));
  const barnYaw = barn.yaw;                                                    // local yaw → world yaw: wyaw(a) = a - barnYaw (rotation about Y)
  const wy = a => a - barnYaw;
  // the hideout inside the barn: a packing crate as a table (local x -0.7, z 0.1), the board game on it, the sauce bottle, sacks as stools along the walls
  const CT = HP.crateTable(ctx); CT.group.position.copy(BG(-.7, .1)); CT.group.rotation.y = wy(.1); ctx.scene.add(CT.group);
  const BGm = HP.boardGame(ctx); BGm.group.position.copy(BG(-.7, .1)).add(V(0, CT.top, 0)); BGm.group.rotation.y = wy(.35); ctx.scene.add(BGm.group);
  const KT = HP.ketchup(ctx); KT.group.position.copy(BG(-.33, -.02)).add(V(0, CT.top, 0)); ctx.scene.add(KT.group);
  const barnSacks = Array.from({ length: 8 }, (_, i) => { const s = HP.sack(ctx, 40 + i); ctx.scene.add(s.group); const lx = -2.4 + (i % 4) * .5, lz = 2.85 - Math.floor(i / 4) * .4;
    s.group.position.copy(BG(lx, lz)).add(V(0, Math.floor(i / 4) * .0, 0)); s.group.rotation.set(0, i * 1.3, (i % 3 - 1) * .08); return s; });
  const notesFly = Array.from({ length: 12 }, (_, i) => { const n = HP.note(ctx, i % 3 ? 'ten' : 'one'); ctx.scene.add(n); return n; });
  // ── cast ──
  const gang = GANG.map(d => ({ def: d, p: R6.make(ctx, d) }));
  const cop = R6.make(ctx, CONSTABLE);
  const ex = (def, ks, seed) => R6.exprTrack(ks.map(([t, n, d]) => [t, typeof n === 'string' ? exOf(def, n, R6.EX) : n, d ?? .2]), seed);
  // ── the camera: four shots ──
  const S2 = T(34), S3 = T(56), S4 = T(87);
  const P1 = (x, y, z) => LW(x, GY(x, z) + y, z).toArray();
  const BC = (x, y, z) => BW(x, BG(x, z).y - barn.origin[1] + y, z).toArray();
  const cam1 = spline([
    [0,          ...P1(SX - 6.6, 1.35, 5.4),  ...P1(SX - .1, 1.55, 2.6), 50],      // frame 0: medium on the signal, the gang at its foot, the line behind
    [.9,         ...P1(SX - 5.6, 1.5, 4.9),   ...P1(SX - .3, 1.65, 2.3), 46],          // fast push-in in the first second
    [T(14),      ...P1(SX - 4.0, 1.85, 3.3),  ...P1(SX - .15, 1.95, 2.45), 40],          // the glove on the green lamp
    [T(20),      ...P1(SX - 3.6, 1.4, 3.6),   ...P1(SX + .4, 1.0, 2.75), 42],       // down to the battery and the red lamp
    [T(26),      ...P1(SX - 3.0, 1.25, 3.5),  ...P1(SX + .5, 1.0, 2.75), 39]], true);
  const cam1b = spline([                                                               // reverse angle on "At three in the morning": the headlight in the dark
    [T(26),      ...P1(SX + 1.0, 1.45, 5.6),  ...P1(SX - 40, 2.6, .5), 47],
    [T(33),      ...P1(SX + 2.4, 1.6, 6.2),   ...P1(SX - 14, 2.0, .4), 48],
    [S2,         ...P1(SX + 2.6, 1.7, 6.4),   ...P1(SX - 10, 2.0, .4), 49]], true);
  const cam2 = spline([
    [S2,         ...P1(mailX + 11, 2.8, 17.5), ...P1(mailX - 1, 1.6, 2.6), 50],
    [T(43),      ...P1(mailX + 8.5, 2.4, 15.0), ...P1(mailX + .2, 1.4, 3.8), 47],
    [S3,         ...P1(mailX + 6.0, 2.1, 13.0), ...P1(mailX + 1.2, 1.1, 5.0), 45]], true);
  const cam3 = spline([
    [S3,         ...BC(-7.5, 2.6, -21),  ...BC(.0, 1.4, -4), 54],                 // the barn and the yard, the gang carries sacks in
    [T(64),      ...BC(-4.2, 2.0, -12),  ...BC(-.2, 1.3, -3), 50],
    [T(68),      ...BC(-1.3, 1.9, -8.6), ...BC(.0, 1.3, -3.6), 49]], true);    // the gang goes in through the doors, away from the camera
  const cam3b = spline([                                                              // inside, days later (listed cut)
    [T(68),      ...BC(.4, 1.65, -2.5),  ...BC(-.72, .85, .15), 47],
    [T(77),      ...BC(.1, 1.55, -2.0),  ...BC(-.75, .75, .2), 44],               // the crate table and the game
    [S4,         ...BC(.45, 1.3, -1.25), ...BC(-.7, .72, .12), 36]], true);
  const cam4 = spline([
    [S4,         ...BC(1.35, 2.25, 1.65), ...BC(-.45, .95, -3.0), 50],                // they run out
    [T(94),      ...BC(.85, 1.75, 1.05), ...BC(-.65, .8, -.25), 46],
    [T(95) + .3, ...BC(.55, 1.55, 1.15), ...BC(-.7, .72, .05), 42],                 // "Almost.": back to the board
    [T(104),     ...BC(.3, 1.75, 1.5),   ...BC(-.75, 1.1, -.45), 46],                // the constable dusts the board
    [T(108),     ...BC(.3, 1.6, 1.05),   ...BC(-.72, .68, .05), 46],              // the prints
    [T(124) - .2, ...BC(-.3, 1.45, .95), ...BC(-.74, .64, .05), 41],            // lands 0.2 s before "money"
    [FD,         ...BC(-.6, 1.38, .82),  ...BC(-.74, .64, .05), 39]], true);
  const camAt = t => t < T(26) ? cam1(t) : t < S2 ? cam1b(t) : t < S3 ? cam2(t) : t < T(68) ? cam3(t) : t < S4 ? cam3b(t) : cam4(t);
  // ── focus track ──
  const gloveP = () => SG.glove.getWorldPosition(V());
  const FT = focusTrack([
    [0, () => greenW], [T(19) + .1, () => redW, { pull: .4 }], [T(26), () => EX.anchors.headlight(), { pull: .5, look: 'wide' }],
    [S2, [...P1(mailX + 1.2, 1.2, 3.5)], { pull: .01 }], [T(48), [...P1(mailX + 1.2, 1.0, 5.2)], { pull: .6 }],
    [S3, [...BC(0, 1.3, -4.5)], { pull: .01, look: 'wide' }], [T(68), [...BC(-.7, .9, .1)], { pull: .8 }],
    [S4, [...BC(-.9, 1.0, -1.2)], { pull: .01 }], [T(95), [...BC(-.7, .7, .1)], { pull: .4, look: 'close' }], [T(108), [...BC(-.72, .66, .12)], { pull: .4, look: 'close' }],
  ]);
  // ── the gang at the signal ──
  const g = gang, glovePt = greenW.clone().add(V(-.12, .02, 0));
  const ex0 = ex(g[0].def, [[0, 'smug'], [T(15), 'effort'], [T(17), 'grin'], [T(26), 'worry'], [T(32), 'surprise']], 1);
  const ex1 = ex(g[1].def, [[0, 'think'], [T(21), 'effort'], [T(23), 'smug'], [T(30), 'worry']], 2);
  const exL = (def, s) => ex(def, [[0, 'calm'], [T(26), 'worry'], [T(33), 'surprise']], s);
  const ex2 = exL(g[2].def, 3), ex3 = exL(g[3].def, 4);
  const exChain = gang.map((q, i) => ex(q.def, [[0, i % 2 ? 'effort' : 'grin'], [T(46) + i * .05, 'smug'], [T(50), 'effort']], 10 + i));
  const exBarn = gang.map((q, i) => ex(q.def, [[0, 'calm'], [T(70) + i * .1, 'deadpan'], [T(75) + i * .07, 'puff'], [T(79) + i * .05, 'smile'], [T(83) + i * .05, i % 2 ? 'laugh' : 'grin'], [S4 + i * .05, 'surprise'], [T(90), 'worry']], 20 + i));
  const exCop = ex(CONSTABLE, [[0, 'calm'], [T(104), 'think'], [T(105) + .3, 'surprise'], [T(108), 'smug']], 30);
  const drawP = (p, S, E, t, look) => { p.mesh.visible = true; p.prox.visible = true; const e = E(t); p.draw({ ...S, E: S.E ? { ...e.E, ...S.E } : e.E, sq: e.sq, ...(look ? { lookAt: look } : {}) }, { t }); };
  const hideAll = () => { for (const q of gang) q.p.draw && q.p.group && (q.p.group.visible = false); };
  const show = (obj, v) => { if (obj) obj.visible = v; };
  // walk helper: from a to b between t0 and t1 (world points), stands before and after
  const walkAB = (G, a, b, t, t0, t1, seed, o = {}) => { const d = b.clone().sub(a), l = d.length(), yaw = Math.atan2(d.z, d.x);
    if (t <= t0) return R6.stand(G, a.toArray(), o.yaw0 ?? yaw, t, { seed }); if (t >= t1) return R6.stand(G, b.toArray(), o.yaw1 ?? yaw, t, { seed });
    const pth = s => a.clone().addScaledVector(d, Math.min(s, l) / l).toArray(); return R6.walk(G, pth, l * seg(t, t0, t1) * .999, { stride: o.stride || .8 }); };

  let cur = null;   // which place the light is set for (set again on the first frame of every render, so chunks start anywhere)
  return {
    dur: FD, camAt,
    cuts: [{ t: T(26), why: 'reverse angle: from the signal to the oncoming train (a 180 deg pan would smear at the line pace)' },
      { t: S2, why: 'from the signal to the mail coach 40 m back along the stopped train' }, { t: S3, why: 'the farm hideout 27 miles away, days later (place and time change)' },
      { t: T(68), why: 'inside the barn on "For days they hid": time passes (days), the gang is already sitting' },
      { t: S4, why: 'reverse angle on "When they fled": from the table to the doors they run out of' }],
    noDof: [],
    mbMin: t => (t > T(26) && t < S2) ? 6 : 4,
    update(ts, tc) {
      const t = tc, night = t < S3;
      place(ctx, camAt(ts));
      // places and light
      line.group.visible = night; DR && DR.group && (DR.group.visible = night); MD && MD.group && (MD.group.visible = night);
      EX.show(night); SG.group.visible = night; for (const s of sacks) s.group.visible = night && t >= S2; for (const s of pile) s.group.visible = night && t >= S2;
      for (const l of lans) l.group.visible = night;
      barn.group.visible = !night; for (const o of [CT.group, BGm.group, KT.group, ...barnSacks.map(s => s.group), ...notesFly]) o.visible = !night;
      if (night) { if (cur !== 'night') { cur = 'night'; line.state('moonhill'); } line.shadowAt(t < S2 ? SX - 4 : mailX + 2, { half: 26, z: 3 }); MD && MD.update && MD.update(ts); }
      else { if (cur !== 'day') { cur = 'day'; line.sky.set('cumulus_day'); ctx.setState('fort_barn', false, true); } barn.update(ts); }
      line.sky.update && line.sky.update(ts);
      // every puppet hidden by default; each shot draws its own
      const vis = (p, v) => { p.mesh.visible = v; p.prox.visible = v; };
      for (const q of gang) vis(q.p, false); vis(cop, false);
      if (night) {
        // ── the train ──
        const sT = sTrain(ts), braking = ts > tb && ts < tStop + .3;
        EX.set({ s: sT, path, t: ts, v: vTrain(ts), smoke: .7, cocks: braking ? .9 : t > tStop ? .35 : 0, burst: tb + .1, night: 1, lamps: 1 });
        // ── signal: green until the glove covers it, red from "lit" ──
        const cover = ss(seg(t, T(15) + .15, T(16) + .25)), red = ss(seg(t, T(22), T(22) + .12));
        SG.set({ green: 1, red, cover });
        if (t < S2) {
          // g0 reaches up with the glove and drops it over the green hood
          const u = seg(t, T(15) - .45, T(16) + .5);
          let S0 = R6.stand(g[0].p.G, LP(SX - .45, SZ - .7).toArray(), Math.atan2(.55, .45), t, { seed: 1 });
          S0 = A.over(S0, t < T(15) - .45 ? A.hold({ side: 'R', at: [.3, .12, .2] }) : A.give(u, { to: glovePt, side: 'R', pass: .5 }));
          if (t > T(26)) S0 = A.over(S0, A.point(EX.anchors.headlight(), { side: 'L', k: ss(seg(t, T(26), T(26) + .4)) }));
          drawP(g[0].p, S0, ex0, t, t < T(26) ? glovePt.toArray() : EX.anchors.headlight().toArray());
          if (cover < .02) A.inHand(g[0].p, 'R', SG.glove, { ...S0, holds: true }); else { SG.glove.parent || SG.group.add(SG.glove); SG.set({ green: 1, red, cover }); }
          // g1 kneels at the battery and clips the lead on "lit"
          const batt = SG.battery.getWorldPosition(V()).add(V(0, .36, 0)), u1 = seg(t, T(21) - .25, T(22) + .3);
          let S1 = R6.kneel(g[1].p.G, LP(SX + 1.0, SZ + .3).toArray(), Math.PI + .25, 1, 'R');
          S1 = A.over(S1, A.give(Math.min(u1, .49), { to: batt, side: 'R' }));
          drawP(g[1].p, S1, ex1, t, batt.toArray());
          // lookouts with lanterns along the line
          [[g[2], SX - 6.5, 4.6, ex2, 0, 3], [g[3], SX - 11, 5.4, ex3, 1, 4]].forEach(([q, x, z, E, li, sd]) => {
            let S = R6.stand(q.p.G, LP(x, z).toArray(), Math.PI * .92, t, { seed: sd });
            S = A.over(S, A.hold({ side: 'L', at: [.18, .2, -.62] }));
            if (t > T(26) + .1 * li) S = A.over(S, A.wave(t, { side: 'R', low: true, k: ss(seg(t, T(26), T(26) + .4)) }));
            drawP(q.p, S, E, t, EX.anchors.headlight().toArray()); A.inHand(q.p, 'L', lans[li].group, S); lans[li].set(1);
          });
          lans[2].group.position.copy(LP(SX - 2.0, SZ + 1.3)); lans[2].set(1);
        } else {
          // ── S2: the human chain from the mail coach door down the bank ──
          const P = .62, n = sacks.length, q0 = (t - S2) / P;
          const hand = k => LP(chainX + (k % 2 ? .25 : -.25), chainZ(k), 1.08);
          const sackAt = qq => { const j = Math.floor(qq), f = qq - j; if (qq < 0) return LP(chainX - .2, 1.15, 1.25 + 0 * f); if (j >= chainN) return null;
            const a = hand(j), b = hand(Math.min(chainN, j + 1)); const e = ss(f); return a.clone().lerp(b, e).add(V(0, .18 * Math.sin(Math.PI * e), 0)); };
          sacks.forEach((s, i) => { const qq = q0 - i * 1.0; const p = sackAt(((qq % n) + n) % n - 1);
            if (!p || qq < -1) { s.group.visible = false; return; } s.group.visible = true; s.group.position.copy(p).add(V(0, -.36, 0)); s.group.rotation.set(.2 * Math.sin(qq * 3), qq * .9, .15 * Math.cos(qq * 2.3)); });
          const landed = Math.floor(clamp((q0 - chainN) / 1.0 + 2, 0, pileN)); pile.forEach((s, i) => { s.group.visible = i < Math.max(3, landed); });
          for (let k = 0; k < chainN; k++) { const q = gang[k % gang.length]; const base = LP(chainX + (k % 2 ? .55 : -.55), chainZ(k));
            let near = null, dmin = 9; for (let i = 0; i < n; i++) { const qq = ((q0 - i) % n + n) % n - 1, d = qq - k; if (Math.abs(d) < Math.abs(dmin)) { dmin = d; near = sackAt(qq); } }
            const turn = clamp(dmin * 1.4, -1, 1), yaw = (k % 2 ? Math.PI : 0) + Math.PI / 2 * (k % 2 ? -1 : 1) * .0 + (k % 2 ? -1 : 1) * (Math.PI / 2 - .5 * turn);
            let S = R6.stand(q.p.G, base.toArray(), yaw, t, { seed: 10 + k, crouch: .94 });
            if (near) { const tgt = near.clone(); S = A.over(S, A.give(.45, { to: tgt.clone().add(V(.12, 0, 0)), side: 'R' })); S = A.over(S, A.give(.45, { to: tgt.clone().add(V(-.12, 0, 0)), side: 'L' })); }
            drawP(q.p, S, exChain[k], t, near ? near.toArray() : null);
          }
          lans.forEach((l, i) => { l.group.position.copy(LP(chainX + 1.6 + i * .5, chainZ(2 + i) + .3)); l.set(1); });
        }
      } else {
        // ── S3 / S4: the barn ──
        const door = BG(.1, -4.4), inA = [BG(-1.75, .05), BG(.3, .25), BG(-1.15, .95), BG(-.25, .95)];
        const yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x), tbl = BG(-.7, .1);
        for (let i = 0; i < 4; i++) {
          const q = gang[i], seat = inA[i];
          let S, look = null;
          if (t < T(68)) {          // carrying sacks across the yard into the barn
            const a0 = BG(-1.2 + i * .9, -9.5 - i * .9), tw0 = S3 + i * .25, tw1 = T(68) - .1 + i * .2;
            S = walkAB(q.p.G, a0, door.clone().add(V(i * .3 - .45, 0, 0)), t, tw0, tw1, 20 + i);
            S = A.over(S, A.hold({ side: 'R', at: [.32, .05, -.05] }));
            const bag = barnSacks[i].group; A.inHand(q.p, 'R', bag, S, { lift: -.3 });
          } else if (t < S4 + .25 + i * .12) {   // sitting round the crate
            S = R6.sit(q.p.G, seat.toArray(), yawTo(seat, tbl), .46);
            if (t > T(75) && t < T(77) && i === 1) S = A.over(S, A.armsUp(seg(t, T(75), T(77)) * .6, { kind: 'fist' }));                 // stretch, bored
            if (i === 0 && t > T(79) - .3 && t < T(82)) S = A.over(S, A.give(seg(t, T(79) - .3, T(82)) * .9, { to: tbl.clone().add(V(.1, CT.top + .05, .05)), side: 'R' }));   // moves a token
            if (i === 2 && t > T(83) - .2 && t < S4) S = A.over(S, A.armsUp(ss(seg(t, T(83) - .2, T(84) + .2)), { kind: 'open' }));              // throws the notes up
            if (i === 3 && t > T(84)) S = A.over(S, A.laugh(t, { k: ss(seg(t, T(84), T(84) + .3)) }));
            look = tbl.clone().add(V(0, .7, 0)).toArray();
            const bag = barnSacks[i].group; bag.position.copy(BG(-2.4 + i * .5, 2.85));
          } else {                  // up and out through the doors
            const t0 = S4 + .25 + i * .12, t1 = t0 + 2.2 + i * .2;
            if (i === 3 && t < T(94) + .2) {    // the last one wipes the table first
              S = R6.stand(q.p.G, BG(-.75, -.62).toArray(), yawTo(BG(-.75, -.62), tbl), t, { seed: 33 });
              const w = Math.max(0, t - T(90)); S = A.over(S, A.give(.45, { to: tbl.clone().add(V(.15 * Math.sin(w * 9), CT.top + .06, .1 * Math.cos(w * 9))), side: 'R' }));
            } else {
              const st = i === 3 ? T(94) + .2 : t0; S = walkAB(q.p.G, i === 3 ? BG(-.75, -.62) : seat, door.clone().add(V(0, 0, -3)), t, st, st + 2.4, 20 + i, { stride: 1.0 });
            }
          }
          drawP(q.p, S, exBarn[i], t, look);
        }
        // notes thrown on "cash"
        notesFly.forEach((n, j) => { const t0 = T(84) - .1, u = t - t0; if (u < 0) { n.position.copy(tbl).add(V(.05 * j - .3, CT.top + .02 + j * .002, .02)); n.rotation.set(0, j, 0); return; }
          // up, then fluttering down (a slow fall), lying flat in the straw once they land
          const a0 = j * 2.4, sp = .55 + (j % 4) * .14, h0 = CT.top + .1, vy = 2.0 + (j % 3) * .3, gq = 2.6, ul = (vy + Math.sqrt(vy * vy + 4 * gq * (h0 - .02))) / (2 * gq), uu = Math.min(u, ul);
          const x = Math.cos(a0) * sp * uu, z = Math.sin(a0) * sp * uu, y = Math.max(.02, h0 + vy * uu - gq * uu * uu) + .004 * j;
          n.position.copy(tbl).add(V(x, y, z)); const f = u < ul ? 1 : 0; n.rotation.set(f * (uu * (3 + j % 3)) + (1 - f) * 0, uu * 2 + j, f * uu * (2 + j % 2)); });
        // the constable: walks in on "On the game board", dusts it on "police found"
        if (t > T(96) - .2) {
          const a0 = BG(-.2, -4.6), b0 = BG(-.75, -.78), tw0 = T(96) - .2, tw1 = T(103);
          let S = walkAB(cop.G, a0, b0, t, tw0, tw1, 40, { yaw1: yawTo(b0, tbl) });
          if (t > T(104) - .2 && t < T(108) + .6) S = A.over(S, A.give(t < T(108) ? .44 : .44 + .56 * seg(t, T(108), T(108) + .6), { to: tbl.clone().add(V(.08 * Math.sin(t * 7), CT.top + .14, .05)), side: 'R' }));
          if (t > T(108) && t < T(115)) S = A.over(S, A.point(tbl.clone().add(V(0, CT.top, 0)), { side: 'L', k: ss(seg(t, T(108), T(108) + .4)) * (1 - ss(seg(t, T(114), T(115)))) }));
          drawP(cop, S, exCop, t, tbl.clone().add(V(0, CT.top, 0)).toArray());
        }
        BGm.set({ dust: ss(seg(t, T(105), T(107) + .2)) });
      }
      focus(ctx, FT, tc, camAt(tc));
    },
  };
}
