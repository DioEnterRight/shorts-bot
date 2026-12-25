// tests/carrom_fixture/film.js (Cons & Coins tests, not a Short): the ward people of cast/in_ward_*.js at a stand-in carrom board, to try every hand of cast/ward_hands.js. The real board and the ward are session 4's.
//   (default) 8.6 s: the hero slides his striker to its place, aims, flicks, a coin runs into the pocket; the old man sulks, is tempted, leans in, flicks and scores; nurse and a second patient clap, the neighbour holds a glass of juice
//   ?act=more 5 s, no board: the old man rises from his seat, presses a powdered palm on the hero's coat (the print stays), the hero holds out the cuff with the pink tag
//   ?top=.8&frame=.02&seat=.52&seat2=.62 other heights: playing surface, frame, the hero's seat, the old man's seat   ?view=film | top | hero | elder | clap | glass    ?bad=gap: every fingertip 4 cm too high (tests/carrom_fixture/touch.mjs must catch it)
// Everything is a pure function of the time. window.CARROM = what touch.mjs reads.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as H from './cast/ward_hands.js';
import { CAST_IN, CAST_OPEN, exOf } from './cast/cast_in.js';
import { build as makeGlass } from './props/juice_glass.js';
import { build as makeTag, onCuff } from './props/laundry_tag.js';
import { WARD_HERO } from './cast/in_ward_hero.js';
import * as M from './kit/mat.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, ALL = { ...CAST_IN, ...CAST_OPEN }, lerp = THREE.MathUtils.lerp;
const QN = (k, d) => +new URLSearchParams(location.search).get(k) || d;
export const TOP = QN('top', .72), SEAT = QN('seat', .45), SEAT2 = QN('seat2', .45), FRAME = QN('frame', .03), HALF = .37, WOOD = .062, SR = .0205, CR = .0155, TH = .011;   // table top + board: playing surface, its frame's height, half its side, the frame's width, striker, coin, their thickness
export const K = { slide: [.7, 1.5], aim: 1.75, flick1: 2.75, in1: 3.35, tempt: 3.2, lean: 4.1, set2: [4.45, 5.0], aim2: 5.2, flick2: 6.0, in2: 6.6, clap: 6.75, end: 8.6 };
const S1 = [V(-.265, 0, .12), V(-.265, 0, -.03)], P1 = V(.345, 0, -.345), S2 = [V(.265, 0, .05), V(.265, 0, .12)], P2 = V(-.345, 0, -.345), Y = TOP + TH / 2;
const on = (p, y = Y) => p.clone().setY(y), shot = (a, b) => b.clone().sub(a).setY(0).normalize();
const C1 = S1[1].clone().lerp(P1, .5), C2 = S2[1].clone().lerp(P2, .55), D1 = shot(S1[1], P1), D2 = shot(S2[1], P2);
const run = (a, b, u) => a.clone().lerp(b, 1 - (1 - u) ** 1.7);
export function build(ctx) { return make(ctx); }
export const K2 = { rise: [.3, 1.6], reach: 2.2, press: 2.7, off: 3.15, cuff: 3.7 };
function more(ctx) {
  const hero = R6.make(ctx, ALL.ward_hero), elder = R6.make(ctx, ALL.ward_elder), tag = makeTag(ctx), seat = new THREE.Mesh(new THREE.CylinderGeometry(.2, .18, .44, 28), M.matte('#6f8f9a', .7)); seat.position.set(.86, .22, 0); seat.castShadow = seat.receiveShadow = true; ctx.scene.add(seat, tag.group);
  const view = ctx.Q.get('view'), cam = view === 'cuff' ? [-.3, 1.3, 1.5, -.12, 1.1, .1, 30] : view === 'press' ? [.0, 1.25, 1.7, .0, 1.1, 0, 32] : [0, 1.5, 4.0, .1, .95, 0, 40], figs = { hero, elder }, face = (d, n, t, sd) => R6.expr({ ...exOf(d, n, R6.EX), blink: R6.blink(t, sd) }), mix = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { mix: [a, b, u] }, REST = { a: [.06, .24, -.95] };
  return { dur: 5, camAt: () => cam, cuts: [], noDof: [], staging: { establish: 1.5 }, contacts: () => [], subjects: () => Object.entries(figs).map(([k, p]) => ({ name: k, head: p.J ? p.J.Hc.toArray() : null, feet: p.J ? p.J.pos.toArray() : null, key: true })),
    update(ts, tc) { const t = tc; place(ctx, cam); ctx.setFocus && ctx.setFocus(3, { max: 0 }); WARD_HERO.print = ALL.ward_hero.print = t >= K2.press ? 1 : 0;
      const HS = R6.stand(hero.G, [-.34, 0, 0], .28, t, { seed: 3 }), chestY = R6.standY(hero.G) + hero.G.TL * .62, u = ss(seg(t, K2.cuff - .5, K2.cuff)), at = V(-.02, chestY + .06, .42), toCam = V(cam[0], cam[1], cam[2]);
      hero.draw({ ...HS, hands: { L: REST, R: REST }, E: face(ALL.ward_hero, 'calm', t, 3) }, { t }); const { p: spot, n: outN } = H.coatPoint(hero, ALL.ward_hero, ...ALL.ward_hero.printAt); HS.hands = { L: REST, R: mix(REST, H.showCuff(hero.G, 'R', at, toCam), u) }; HS.lookAt = t < 3.4 ? [.6, 1.3, .3] : [.2, 1.4, 2]; HS.E = face(ALL.ward_hero, t < K2.press ? 'smile' : t < 3.4 ? 'hide' : 'smile', t, 3); hero.draw(HS, { t }); tag.group.visible = u > .02; onCuff(hero, 'R', tag, cam);
      const ES = H.standUp(R6, elder.G, V(.86, 0, 0), Math.PI, .45, seg(t, ...K2.rise), { step: .36 }), w = ss(seg(t, K2.reach, K2.press)) * (1 - ss(seg(t, K2.off, K2.off + .45))), lap = { chest: [.24, .02, -.42], kind: 'fist', palmB: [-1, 0, 0], poleB: [-.1, .9, -.5] }, up1 = ss(seg(t, .5, 1.5));
      ES.hands = { L: mix(mix(lap, REST, up1), H.press(elder.G, 'L', spot, outN.clone().negate()), w), R: mix(lap, REST, up1) }; ES.lookAt = [-.3, 1.3, .3]; ES.E = face(ALL.ward_elder, t < 1.7 ? 'cross' : 'delight', t, 5); elder.draw(ES, { t }); window.CARROM = { t, figs, H, K2, spot }; } };
}
async function make(ctx) {
  const Q = ctx.Q, view = Q.get('view') || 'film', lift = Q.get('bad') === 'gap' ? .04 : 0; ctx.setRange(.05, 200);
  await (await import('./world/studio.js')).build(ctx, { size: 3, color: '#cdc4b8' }); ctx.setState('studio'); ctx.scene.background = new THREE.Color('#dfe3da');
  if (Q.get('act') === 'more') return more(ctx);
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ctx.scene.add(o); return o; }, wood = M.wood({ col: '#7a4a28', boards: 2, tile: .8, worn: .2, seed: 3 }), ply = M.matte('#e3bd84', .6), ink = M.matte('#241a1c', .7);
  add(M.G.boxUV(M.G.rbox(2 * (HALF + WOOD), .03, 2 * (HALF + WOOD), .004)), wood, 0, TOP - .016, 0); add(new THREE.BoxGeometry(2 * HALF, .004, 2 * HALF), ply, 0, TOP - .002, 0);
  for (const s of [-1, 1]) { add(M.G.boxUV(M.G.rbox(WOOD, FRAME, 2 * (HALF + WOOD), .006)), wood, s * (HALF + WOOD / 2), TOP + FRAME / 2, 0); add(M.G.boxUV(M.G.rbox(2 * HALF, FRAME, WOOD, .006)), wood, 0, TOP + FRAME / 2, s * (HALF + WOOD / 2)); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(new THREE.CylinderGeometry(.026, .026, .003, 28), ink, x * .345, TOP + .0005, z * .345);
  for (const s of [-1, 1]) { for (const d of [.25, .28]) { add(new THREE.BoxGeometry(.003, .001, .46), ink, s * d, TOP + .0006, 0); add(new THREE.BoxGeometry(.46, .001, .003), ink, 0, TOP + .0006, s * d); } }
  add(new THREE.TorusGeometry(.075, .0016, 6, 60).rotateX(PI / 2), ink, 0, TOP + .0004, 0);
  add(new THREE.CylinderGeometry(.12, .2, TOP - .03, 24), M.matte('#8fa3a8', .5), 0, (TOP - .03) / 2, 0);
  const disc = (r, c, x, z) => { const o = add(new THREE.CylinderGeometry(r, r, TH, 32), M.matte(c, .4), x, Y, z); const e = new THREE.Mesh(new THREE.TorusGeometry(r * .62, .0012, 6, 32).rotateX(PI / 2), ink); e.position.y = TH / 2; o.add(e); return o; };
  const strikerA = disc(SR, '#f7f2e2', 0, 0), strikerB = disc(SR, '#f7f2e2', 0, 0), coin1 = disc(CR, '#2a2226', 0, 0), coin2 = disc(CR, '#c8323a', 0, 0);
  for (const [x, z, c] of [[.02, .03, '#e8cf9a'], [-.05, .1, '#2a2226'], [.1, .14, '#e8cf9a'], [-.12, .2, '#e8cf9a'], [.16, .22, '#2a2226']]) disc(CR, c, x, z);
  for (const [x, h] of [[-.8, SEAT - .01], [.8, SEAT2 - .01]]) add(new THREE.CylinderGeometry(.19, .17, h, 28), M.matte('#6f8f9a', .7), x, h / 2, 0);
  const mk = id => { const p = R6.make(ctx, ALL[id]); p.id = id; return p; }, hero = mk('ward_hero'), elder = mk('ward_elder'), nurse = mk('ward_nurse'), boy = mk('ward_patient2'), mate = mk('ward_patient'), g = makeGlass(ctx); ctx.scene.add(g.group); g.group.userData.szGrip = 'handle';
  const face = (p, n, t, sd) => R6.expr({ ...exOf(p.def || ALL[p.id], n, R6.EX), blink: R6.blink(t, sd) }), up = v => v.clone().add(V(0, lift, 0)), mix = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { mix: [a, b, u] };
  const back = (s, d) => on(s).addScaledVector(d, -SR), EAST = V(1, 0, 0), WEST = V(-1, 0, 0);
  // where the discs are
  const discs = t => { const a = t < K.slide[0] ? S1[0] : t < K.slide[1] ? S1[0].clone().lerp(S1[1], ss(seg(t, ...K.slide))) : t < K.flick1 ? S1[1] : run(S1[1], C1.clone().addScaledVector(D1, -(SR + CR)), seg(t, K.flick1, K.flick1 + .2)), h1 = K.flick1 + .13, c1 = t < h1 ? C1 : run(C1, P1, seg(t, h1, K.in1));
    const b = t < K.set2[0] ? S2[0] : t < K.flick2 ? S2[0].clone().lerp(S2[1], ss(seg(t, ...K.set2))) : run(S2[1], C2.clone().addScaledVector(D2, -(SR + CR)), seg(t, K.flick2, K.flick2 + .2)), h2 = K.flick2 + .13, c2 = t < h2 ? C2 : run(C2, P2, seg(t, h2, K.in2));
    return { a, b, c1, c2 }; };
  // one player's shooting hand: slides the striker, lies closed behind it, shoots the finger out, stays a moment, goes back to the frame
  const shooter = (p, side, t, d, T) => { const G = p.G, restAt = H.rest(G, side, up(T.rest), T.ahead), top = on(T.disc(d), TOP + TH), sl = H.slide(G, side, up(top), T.ahead), over = H.slide(G, side, up(top).add(V(0, .07, 0)), T.ahead), cock = H.cocked(G, side, up(back(T.at, T.dir)), T.dir, T.ahead), out = H.flick(G, side, up(back(T.at, T.dir)), T.dir, T.ahead), lifted = { ...cock, p: cock.p.clone().add(V(0, .06, 0)) };
    const [s0, s1] = T.slide; if (t < s0 - .12) return mix(restAt, over, ss(seg(t, s0 - .5, s0 - .12))); if (t < s0) return mix(over, sl, ss(seg(t, s0 - .12, s0))); if (t < s1) return sl; if (t < s1 + .12) return mix(sl, lifted, ss(seg(t, s1, s1 + .12))); if (t < s1 + .26) return mix(lifted, cock, ss(seg(t, s1 + .12, s1 + .26)));
    if (t < T.flick) return cock; if (t < T.flick + .3) return out; return mix(out, restAt, ss(seg(t, T.flick + .3, T.flick + .75))); };
  const HERO = { rest: V(-(HALF + WOOD / 2), TOP + FRAME, .2), ahead: EAST, disc: d => d.a, at: S1[1], dir: D1, slide: K.slide, flick: K.flick1 }, ELDER = { rest: V(HALF + WOOD / 2, TOP + FRAME, .2), ahead: WEST, disc: d => d.b, at: S2[1], dir: D2, slide: K.set2, flick: K.flick2 };
  const CAMS = { film: [0, 1.95, 3.7, 0, .84, -.1, 46], top: [0, 1.75, .85, 0, .72, .02, 40], hero: [.15, 1.12, .95, -.33, .8, .02, 34], elder: [-.15, 1.12, 1.0, .33, .8, .06, 34], clap: [0, 1.35, 1.75, .02, 1.05, -.85, 34], glass: [.95, 1.2, .9, .78, 1.0, -.85, 30] }, cam = CAMS[view] || CAMS.film;
  const figs = { hero, elder, nurse, boy, mate };
  const api = { dur: K.end, camAt: () => cam, cuts: [], noDof: [], staging: { establish: 1.5, free: [{ match: 'glass', t0: 0, t1: 99, why: 'held all the time' }] }, contacts: () => [],
    subjects: () => ['hero', 'elder'].map(k => ({ name: k, head: figs[k].J ? figs[k].J.Hc.toArray() : null, feet: figs[k].J ? figs[k].J.pos.toArray() : null, key: true })),
    update(ts, tc) { const t = tc, d = discs(t); place(ctx, cam); ctx.setFocus && ctx.setFocus(3, { max: 0 });
      strikerA.position.copy(on(d.a)); strikerB.position.copy(on(d.b)); strikerB.visible = t > 3.9; strikerA.visible = t < 4.0; coin1.position.copy(on(d.c1)); coin2.position.copy(on(d.c2)); coin1.visible = t < K.in1; coin2.visible = t < K.in2;
      { const G = hero.G, S = R6.sit(G, [-.8, 0, 0], 0, SEAT), w = ss(seg(t, .2, .7)) * (1 - ss(seg(t, 3.3, 3.8))); S.lean = lerp(.05, .17, w); S.lookAt = on(t < K.flick1 ? d.a : t < 3.6 ? d.c1 : S2[1]).lerp(V(.1, 1.0, 1.2), .3).toArray(); if (t > 3.7 && t < 4.4 || t > K.in2) S.lookAt = [.8, 1.35, .35];
        S.hands = { R: shooter(hero, 'R', t, d, HERO), L: H.rest(G, 'L', up(V(-(HALF + WOOD / 2), TOP + FRAME, -.2)), EAST) }; S.E = face(hero, t < K.slide[1] ? 'smile' : t < K.flick1 + .15 ? 'focus' : t < 4 ? 'delight' : t < K.in2 ? 'calm' : 'delight', t, 3); hero.draw(H.waiting(S, t, { seed: 1, k: t > K.slide[0] - .5 && t < 3.6 ? 0 : 1 }), { t }); }
      { const G = elder.G, S = R6.sit(G, [.8, 0, 0], PI, SEAT2), w = ss(seg(t, 3.7, 4.2)) * (1 - ss(seg(t, 6.5, 7.0))); S.lean = lerp(-.03, .17, w); S.lookAt = V(1.6, .9, 1.4).lerp(V(0, TOP, .1), ss(seg(t, K.tempt, 3.7))).lerp(on(t < K.flick2 ? d.b : d.c2).lerp(V(-.1, 1.0, 1.2), .3), ss(seg(t, 4.0, 4.4))).toArray(); if (t > K.in2 + .1) S.lookAt = [-.5, 1.35, .9];
        const lap = { chest: [.24, .02, -.42], kind: 'fist', palmB: [-1, 0, 0], poleB: [-.1, .9, -.5] }, w2 = ss(seg(t, 3.7, 4.1)), L0 = H.rest(G, 'L', up(V(HALF + WOOD / 2, TOP + FRAME, -.16)), WEST), side = 'L'; S.hands = { L: mix(lap, shooter(elder, side, t, d, ELDER), w2), R: mix(lap, H.rest(G, 'R', up(V(HALF + WOOD / 2, TOP + FRAME, -.2)), WEST), w2) };
        S.E = face(elder, t < K.tempt ? 'sulk' : t < 4.2 ? 'tempted' : t < K.flick2 + .15 ? 'focus' : t < K.in2 ? 'tempted' : 'delight', t, 5); elder.draw(H.waiting(S, t, { seed: 2, k: t < K.tempt ? .5 : t > K.set2[0] - .5 && t < 6.9 ? 0 : 1 }), { t }); }
      for (const [p, x, ph] of [[nurse, -.42, 0], [boy, .22, .06]]) { const pos = V(x, 0, -.98), S = R6.stand(p.G, pos.toArray(), PI / 2, t, { seed: ph * 40 + 2 }), u = ss(seg(t, K.clap - .4, K.clap)), base = R6.standY(p.G) + p.G.TL, mid = pos.clone().add(V(0, base - .2, .3)), cl = H.clap(p.G, mid, V(0, 0, 1), Math.max(0, t - K.clap) + ph);
        const hang = { a: [.06, .24, -.95] }; S.hands = { L: mix(hang, cl.L, u), R: mix(hang, cl.R, u) }; S.lookAt = t < K.clap ? [0, .75, .4] : [.5, 1.2, 1.4]; S.E = face(p, t < 3.0 ? 'calm' : t < 4 ? 'smile' : t < K.in2 ? 'tempted' : 'delight', t, 7 + ph * 50); p.draw(H.waiting(S, t, { seed: 3 + ph * 50, k: t < K.clap - .4 ? 1 : 0 }), { t }); }
      { const p = mate, pos = V(.84, 0, -.98), S = R6.stand(p.G, pos.toArray(), PI / 2, t, { seed: 9 }), base = R6.standY(p.G) + p.G.TL, q = pos.clone().add(V(-.19, base - .22 + .01 * Math.sin(t * 1.7), .33)); S.hands = { R: { ...H.glass(q), pole: V(-.9, -.6, -.1) }, L: { a: [.06, .24, -.95] } }; S.lookAt = [0, .75, .4]; S.E = face(p, t < K.in2 ? 'calm' : 'delight', t, 11); p.draw(S, { t }); g.group.position.copy(q); g.group.updateMatrixWorld(true); }
      window.CARROM = { t, figs, discs: d, H, K, back1: back(S1[1], D1), back2: back(S2[1], D2), tops: { a: on(d.a, TOP + TH), b: on(d.b, TOP + TH) }, frame: TOP + FRAME, top: TOP }; } };
  return api;
}
