// film.js: BAT FIXTURE (Cons & Coins tests, not a Short). The batting form of cricket_kid (cast/in_cricket.js CRICKET_BATTER) walks into a gully with the 3D bat (props/cricket_bat.js) in his right hand,
// takes his stance, the left hand closes above the right, two taps, the backlift, a stride and a straight drive: the taped ball leaves the face on the frame it meets it. He holds the finish and smiles.
//   ?act=drive (default) | carry (the walk alone, round and round) | pair (the pack's KID, the boy with the slung bat, the batter in his stance: studio)
//   ?view=film (default: the moving camera) | front | three | bowler | keeper (fixed, whole figure) | fists (close on both hands, from the film's side)      ?bg=gully (default) | studio
//   ?bad=gap: the bat hangs 8 cm in front of the fists · ?bad=swap: the right hand on top · both must fail (tools/bat_lib.py plants them)
// Pure function of time. Run: python sz/ours/tools/bat_lib.py check | sheet
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss } from './core/cam.js';
import * as R6 from './cast/figure.js';
import * as A from './cast/acting.js';
import { CAST_CIVIL } from './cast/costumes_civil.js';
import { CAST_OPEN, CAST_IN, FORMS, exOf } from './cast/cast_in.js';
import { build as makeBat, ball as makeBall, DIM } from './props/cricket_bat.js';
import * as BP from './props/cricket_bat_play.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), F30 = n => n / 30;
export const K = { walk: F30(54), grip: F30(75), stand: F30(80), tap: [F30(90), F30(104)], lift: F30(112), top: F30(127), act: F30(136), hit: F30(142), thru: F30(151), smile: F30(174) };   // every beat on a frame of 30 fps

export async function build(ctx) {
  const Q = ctx.Q, act = Q.get('act') || 'drive', view = Q.get('view') || 'film', bad = Q.get('bad') || '', studio = (Q.get('bg') || (act === 'pair' ? 'studio' : 'gully')) === 'studio', def = FORMS.cricket_batter;
  ctx.setRange(.1, 400);
  if (studio) { await (await import('./world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' }); ctx.setState('studio'); ctx.scene.background = new THREE.Color('#e9dcc6'); } else await (await import('./gully.js')).build(ctx);
  const a = R6.make(ctx, def), G = a.G, B = makeBat(ctx), W = act === 'drive' ? makeBall(ctx) : null; ctx.scene.add(B.group); B.group.userData.szGrip = 'handle'; if (W) ctx.scene.add(W.group);
  const pals = act === 'pair' ? [[CAST_CIVIL.kid, -.98], [(CAST_IN.cricket_kid || CAST_OPEN.cricket_kid), -.02]].map(([d, x]) => [R6.make(ctx, d), d, x]) : [];
  const YAW = 0, at0 = V(act === 'pair' ? 1.0 : 0, 0, 0), bowler = V(9, 1.35, .25), st = def.stride || .6, face = (n, t) => R6.expr({ ...exOf(def, n, R6.EX), blink: R6.blink(t, 3) });
  // ── the walk in: along the wall to a step before the crease, the bat in the right hand on the camera's side ──
  const w0 = V(-1.62, 0, .3), w1 = V(-.2, 0, .2), dist = w1.distanceTo(w0), along = q => w0.clone().lerp(w1, q / dist).toArray(), sAt = t => dist * (1 - (1 - Math.min(1, t / K.walk)) ** 1.35);
  const walkAt = (s, path, o = {}) => { const S = R6.walk(G, path, s, { stride: st, lean: .05, amp: .9, ...o }); return BP.carry(G, S, { swing: Math.cos(Math.PI * 2 * s / st) }); };
  const KB = { tap: K.tap, lift: K.lift, top: K.top, act: K.act, hit: K.hit, thru: K.thru }, bat0 = (t, look) => BP.batting(G, t, KB, { pos: at0, yaw: YAW, look, swap: bad === 'swap' });
  const hit = bat0(0).hit;
  // the ball: from the bowler's hand, one bounce, onto the face at K.hit, back past the bowler
  const ballAt = BP.flight(K.hit, hit);
  // a short trail behind the flying ball (where it was up to 1.3 frames ago, after the hit a shorter one, that stays in front of the bat): so a still tells a flying ball from one that lies there
  const trail = W && [0, 1].map(k => { const m = new THREE.Mesh(new THREE.CylinderGeometry(DIM.ball * (k ? .5 : .92), DIM.ball * .08, 1, 20, 1, true).translate(0, -.5, 0), new THREE.MeshBasicMaterial({ color: k ? '#fff3c4' : '#e8483a', transparent: true, opacity: k ? .75 : .5, depthWrite: false, side: THREE.DoubleSide })); m.name = 'ball trail'; ctx.scene.add(m); return m; });
  // the hit: a small burst of short strokes at the face for three frames, on the ball's side
  const burst = W && (() => { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: '#fff7df' }), ink = new THREE.MeshBasicMaterial({ color: '#1d1722' }); g.name = 'hit burst'; for (let i = 0; i < 7; i++) { const a = -1.25 + i * 2.5 / 6; for (const [w, mat, z] of [[.02, ink, 0], [.011, m, .004]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(.085 + (i % 2) * .03, w, .002), mat); o.position.set(Math.cos(a) * .135, Math.sin(a) * .135, z); o.rotation.z = a; g.add(o); } } g.position.copy(hit).add(V(0, 0, .07)); ctx.scene.add(g); return g; })();
  const drawTrail = t => { if (burst) { const u = (t - K.hit) * 30; burst.visible = u > -.01 && u < 2.6; burst.scale.setScalar(1 + .28 * Math.max(0, u)); } if (!trail) return; const from = t > K.hit ? Math.max(K.hit, t - .35 / 30) : t - 1.3 / 30, p = ballAt(t), d = p.clone().sub(ballAt(from)), l = d.length(), on = t > K.hit - .6 && t < K.hit + .8 && l > .03; for (const m of trail) { m.visible = on; if (on) { m.position.copy(p); m.scale.set(1, l, 1); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); } } };
  const where = t => act === 'carry' ? V(0, 0, 0) : act === 'pair' ? V(0, 0, 0) : t < K.stand ? w1.clone().setX(along(sAt(t))[0]).lerp(at0, ss(seg(t, K.walk, K.stand))) : at0.clone().add(V(.13 * ss(seg(t, K.top, K.act)), 0, 0));
  const pose = t => {
    if (act === 'pair') { const r = bat0(0, null); r.S.lookAt = [2.2, .9, 6]; r.S.E = face('smile', t); return r; }
    if (act === 'carry') { const s = .74 * t, r = walkAt(s, q => [q - s, 0, 0]); r.S.E = face('smile', t); return r; }
    const eye = t < K.hit - .62 ? bowler : ballAt(Math.min(t, K.hit + .9)).add(V(0, .4 * ss(seg(t, K.hit - .62, K.hit - .2)), 0));   // a little over the ball: a head bowed right down hides the eyes under any cap
    if (t < K.walk) { const r = walkAt(sAt(t), along); r.S.E = face('smile', t); return r; }
    if (t < K.stand) {   // from the last step into the stance: the feet step, the bat swings down in front, the right hand never leaves its place, the left one closes over it
      const u = seg(t, K.walk, K.stand), from = walkAt(dist, along), to = bat0(t, bowler), S = A.stepInto(G, { ...from.S, hands: {} }, null, null, u, { to: to.S }), w = ss(u), off = S.pos.clone().sub(V(...from.S.pos.toArray?.() ?? from.S.pos)), b0 = { ...from.bat, end: from.bat.end.clone().add(off) }, bat = BP.blendBat(b0, to.bat, w);
      S.hipOff = to.S.hipOff.map(x => x * w); S.roll = (to.S.roll || 0) * w; S.lookAt = bowler.toArray(); delete S.head; const r = BP.reach(G, S, bat, { frame: to.frame, w, rest: from.S.hands.L, left: ss(seg(t, K.walk + .12, K.grip)), swap: bad === 'swap' }); r.E = face('calm', t); return { S: r, bat }; }
    const r = bat0(t, t > K.smile ? camAt(t).slice(0, 3) : eye); r.S.E = face(t < K.lift - .1 ? 'calm' : t < K.hit ? 'focus' : t < K.hit + .12 ? 'effort' : t > K.smile ? 'laugh' : 'smile', t); if (t >= K.hit && t < K.hit + 2 / 30) r.S.sq = .95; return r; };
  const ring = (az, d, h, look, fov) => [look[0] + d * Math.cos(az), h, look[2] + d * Math.sin(az), ...look, fov], deg = Math.PI / 180;
  const camAt = t => {
    if (act === 'pair') return [0, 1.05, 7.6, .06, .78, 0, 27];
    const c = where(t);
    if (view === 'fists') { const r = pose(t), p = r.bat.end.clone().addScaledVector(r.bat.dir, .1); return [p.x + .62, p.y + .28, p.z + 1.12, p.x, p.y, p.z, 24]; }
    const VW = { front: 90, three: 48, bowler: 8, keeper: 176 }[view]; if (VW) return ring(VW * deg, 4.6, 1.0, [c.x + .08, .8, .1], 31);
    if (act === 'carry') return ring(60 * deg, 4.4, 1.0, [.05, .74, 0], 30);
    const u = ss(seg(t, 0, K.act)), g = ss(seg(t, K.act, K.thru + .7)), w = ss(seg(t, 0, K.stand)); return ring((66 - 14 * u + 24 * g + .4 * t) * deg, 4.3 - .3 * u, 1.02 - .1 * u + .02 * t, [-.62 * (1 - w) - .02 + .24 * g, .76 + .07 * g, .08], 38);
  };
  return {
    dur: act === 'pair' ? 1 : L.DUR, camAt, cuts: [], noDof: [{ t0: 0, t1: 99, why: 'a test film' }],
    staging: { establish: 1.5, free: [{ match: 'taped ball', t0: 0, t1: 99, why: 'bowled and hit: it flies' }] },
    subjects: () => [{ name: def.name, head: a.J ? a.J.Hc.toArray() : null, feet: a.J ? a.J.pos.toArray() : null, key: true }], hit: () => hit.toArray(), K,
    update(ts, tc) { place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(4, { max: 0 }); const t = tc, r = pose(t); a.draw(r.S, { t });
      if (bad === 'gap') r.bat = { ...r.bat, end: r.bat.end.clone().addScaledVector(r.bat.face, .08) }; B.place(r.bat);
      if (W) { W.group.position.copy(ballAt(t)); W.group.rotation.set(0, .4, -t * 14); drawTrail(t); }
      for (const [p, d, x] of pals) p.draw({ ...R6.stand(p.G, [x, 0, 0], Math.PI / 2 - .2, t, { seed: 2 }), hands: { L: { a: [.04, .4, -.8] }, R: { a: [.04, .4, -.8] } }, E: R6.expr(exOf(d, 'smile', R6.EX)) }, { t }); },
  };
}
