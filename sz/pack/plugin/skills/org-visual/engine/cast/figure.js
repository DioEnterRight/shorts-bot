// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/figure.js: the 2D-drawn, 3D-skeleton puppet ("figure") used for the characters. The SKELETON lives in the 3D world (metres); the DRAWING is 2D and is regenerated every frame
// from the skeleton, the camera and the sun. It is shown on a billboard card that writes depth (zMap) and receives the sun's shadow.
// Exports: make(ctx, def, o) → puppet · motions walk / stand / kneel / sit / swingArm / mixS (return part of a state S) · face EX / expr / mixE / blink / exprTrack / talkE
//          · proportions G0, G_HERO, G_OLD · helpers sst, bump, standY, footAnkle, solve, drawHat, mixC.
// Usage: const p = make(ctx, def); then each frame p.draw(S, { t }) with a state S built from the motion helpers (S = { ...stand(G, pos, yaw, t), hands, E, … }).
// ARMS: segment lengths come from the character (def.G; with G_HERO a raised palm reaches above the hat). The shoulder lifts when the arm is raised and moves forward when it reaches forward;
//       the elbow always visibly bends (soft reach 93 % → 99.5 % of the arm length), the default elbow pole is outwards and backwards, a limb is a "noodle" 6.3 % of D thick with a rounded bend.
// PALMS: mitten def.mitten { col, cuff, knit } (knitted, thumb, ribbed cuff), glove def.glove { col, cuff, flare } (leather, flared cuff, fingers).
//       A palm has a 3D frame (axis along the forearm, palm normal, thumb) and is drawn as the outline of projected 3D solids: it mirrors itself (left / right) and foreshortens in perspective.
//       Kinds: fist, open, grip (wraps a bar h.bar given in world space: the fist sits on the bar and the bar emerges from under the fingers), point, two (two fingers: V sign; with spread 0 a salute),
//       wave (spread fingers), pocket (hand in a pocket, not drawn).
// BOOTS: def.boot { col, sole, lace }: shaft, heel, toe cap, sole, laces; the foot rolls around the heel (pitch < 0, toe up) or the ball (pitch > 0, heel up).
// HAND TARGETS (S.hands.L | R): p (wrist in world) · a [forward, out, up] in arm lengths · grip (palm centre in world) · bar { a, b } | { p, d, len } (+ p = grip point on the bar: { bar, p }; with bar, grip is ignored)
//       · head [forward, out, up] in R from the head centre · chest [forward, out, up] in m from the neck · aim (point the hand points at; reach) · mix [A, B, u] (smooth blend of two targets).
//       Orientation: palm / dir (world), palmB / dirB ([forward, out, up] in the body frame, "out" mirrored by side), kind, spread, pole (elbow), straight.
// FEET (S.feet.L | R): p (ground point under the ankle for a flat foot), pitch (positive = heel up), lift, yaw, pole; or ank (ankle directly in world space).
// EXTRA S FIELDS: hatUp (headwear offset up, in R), hatTilt, hatOff.
// make(ctx, def, o) → { mesh, draw(S, opt), J (last joints), grip(k) → wrist, palm(k) → palm centre, dispose }.
// S: { pos [x, y, z] ground point under the hips, yaw (0 = +X, positive towards +Z), hipY | crouch, hipOff [forward, left], bob, lean, roll, twist, spine,
//      head { yaw, pitch, tilt } | lookAt [x, y, z], feet { L, R }, hands { L, R }, E (face parameters, see EX), talk 0–1, sq (head squash), on }
import * as THREE from 'three';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
export const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const bump = (x, a, b) => x <= a || x >= b ? 0 : Math.sin(Math.PI * (x - a) / (b - a));
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Y = v3(0, 1, 0), A3 = a => a.isVector3 ? a.clone() : v3(a[0], a[1], a[2]);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

export const OUT = '#1d1722', SKIN = '#fcfbf7', SHADE = '#ded6ec', SHADE2 = 'rgba(206,198,232,.55)', RIM = '#fff6dc';
// proportions (D = head diameter .52 m): height 3.45 D, torso ≈ 1.05 D, legs 1.42 D, limb thickness 6.3 % D = outline width.
// extra fields: ankle .06 above the ground (boot), handL palm length from wrist to fingertips, handW palm width, cuffL cuff length back along the forearm, shRise / shFwd shoulder motion, heel / ball roll pivot points.
export const G0 = { R: .26, TL: .56, BW: .2, hipW: .075, shW: .13, shDrop: .15, th: .355, sh: .355, ua: .29, fa: .28, ankle: .06, neck: .76, wLimb: .034, wOut: .03,
  hand: .026, foot: .078, handL: .13, handW: .086, cuffL: .045, shRise: .055, shFwd: .035, heel: .045, ball: .09, bootK: 1 };
// hero (mittens, knitted hat .20 m tall on a .52 m head): arms .31 + .30 → the tip of a raised mitten is .12–.14 m above the top of the hat dome (armsUp / arm straight up; measured with solve).
export const G_HERO = { ua: .31, fa: .30, th: .355, sh: .355, ankle: .06, handL: .13, handW: .088, cuffL: .045, shRise: .06 };
// old driver (egg-shaped, short legs, big leather gloves with cuffs)
export const G_OLD = { R: .27, TL: .58, BW: .25, hipW: .095, shW: .165, shDrop: .19, th: .285, sh: .285, ua: .3, fa: .29, ankle: .065, handL: .135, handW: .1, cuffL: .085, bootK: 1.12 };
export const standY = G => (G.th + G.sh) * .985 + G.ankle;

// ── skeleton ──
function ik2(A, T, l1, l2, pole) {   // two-joint limb: root A, target T, pole = direction the middle joint bends towards
  const d = T.clone().sub(A), D = d.length() || 1e-6, Dc = clamp(D, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3), n = d.multiplyScalar(1 / D);
  const a = (l1 * l1 - l2 * l2 + Dc * Dc) / (2 * Dc), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  const pv = pole.clone().addScaledVector(n, -pole.dot(n)); if (pv.lengthSq() < 1e-8) pv.set(0, 1, 0).addScaledVector(n, -n.y); pv.normalize();
  return { m: A.clone().addScaledVector(n, a).addScaledVector(pv, h), e: A.clone().addScaledVector(n, Dc) };
}
// ankle from the foot-plant point fp (ground point under the ankle for a flat foot) and the foot direction fd: the foot rolls around the heel (pit < 0, toe up)
// or the ball (pit > 0, heel up); pit 0 = whole foot flat. The support point stays on the ground, so the foot does not slide while rolling.
export function footAnkle(G, fp, fd, pit = 0) {
  const k = G.bootK || 1, hb = G.heel * k, bf = G.ball * k, ah = G.ankle, c = Math.cos(pit), s = Math.sin(pit), [px, lx] = pit >= 0 ? [bf, -bf] : [-hb, hb];
  return A3(fp).addScaledVector(fd, px + lx * c + ah * s).addScaledVector(Y, -lx * s + ah * c);
}
const barOf = b => b.a && b.b ? { a: A3(b.a), b: A3(b.b) } : { a: A3(b.p).addScaledVector(A3(b.d).normalize(), -(b.len ?? .3)), b: A3(b.p).addScaledVector(A3(b.d).normalize(), b.len ?? .3) };
const onSeg = (a, b, q) => { const d = b.clone().sub(a), l2 = d.lengthSq() || 1e-9; return a.clone().addScaledVector(d, clamp(q.clone().sub(a).dot(d) / l2)); };
// default palm normal by kind (fist: towards the body, open: up, wave / two: forward, point: down, grip: perpendicular to the bar and the forearm, towards the bar from above)
function palmDefault(kind, sg, J, hx, bar) {
  const { Fc, Lc, Tup } = J, med = Lc.clone().multiplyScalar(-sg);
  if (kind === 'grip' && bar) { const n = v3().crossVectors(bar.b.clone().sub(bar.a).normalize(), hx); if (n.lengthSq() < 1e-6) return med.addScaledVector(Fc, -.25); n.normalize();
    return n.dot(Fc) * .5 - n.dot(Tup) * .5 + n.dot(med) * .2 < 0 ? n.negate() : n; }
  if (kind === 'open') return Tup.clone().multiplyScalar(.8).addScaledVector(Fc, .4).addScaledVector(med, .2);
  if (kind === 'wave' || kind === 'two') return Fc.clone().addScaledVector(med, .15);
  if (kind === 'point') return Tup.clone().multiplyScalar(-.7).addScaledVector(med, .5);
  return med.addScaledVector(Fc, -.25);
}
// hand target → { T (point), palmT (true if T is the palm centre, otherwise the wrist), kind, pole, palm + palmW, dir + dirW, bar, spread, straight, kinds (default palm) } | { mix: [A, B, u], … }
const slerpV = (a, b, u) => { const th = Math.acos(clamp(a.dot(b), -1, 1)); if (th < 1e-4) return a.clone().lerp(b, u).normalize();
  if (th > Math.PI - 1e-3) { const m = v3().crossVectors(a, Math.abs(a.y) < .9 ? Y : v3(1, 0, 0)).normalize(); return u < .5 ? slerpV(a, m, u * 2) : slerpV(m, b, u * 2 - 1); }
  const s = Math.sin(th); return a.clone().multiplyScalar(Math.sin((1 - u) * th) / s).addScaledVector(b, Math.sin(u * th) / s); };
function handTarget(G, J, sg, h, sh0, AL, Dn) {
  const { Fc, Lc, Tup, Hc, Fh, Lh, Uh, N } = J, R = G.R;
  const B3 = a => a.isVector3 ? a.clone() : Fc.clone().multiplyScalar(a[0]).addScaledVector(Lc, sg * a[1]).addScaledVector(Tup, a[2]);
  const palm = h.palm ? A3(h.palm) : h.palmB ? B3(h.palmB) : null, dir = h.dir ? A3(h.dir) : h.dirB ? B3(h.dirB) : null;
  const base = { kind: h.kind || 'fist', pole: h.pole ? A3(h.pole) : h.poleB ? B3(h.poleB).normalize() : Fc.clone().multiplyScalar(-.55).addScaledVector(Lc, sg * .75).addScaledVector(Tup, -.25),
    palm, palmW: palm ? 1 : 0, dir, dirW: dir ? 1 : 0, straight: !!h.straight, spread: h.spread };
  if (h.mix) { const [A, B, u] = h.mix, a = handTarget(G, J, sg, A || {}, sh0, AL, Dn), b = handTarget(G, J, sg, B || {}, sh0, AL, Dn);
    const vw = (x, xw, y, yw) => x && y ? [x.clone().lerp(y, u), lerp(xw, yw, u)] : x ? [x.clone(), xw * (1 - u)] : y ? [y.clone(), yw * u] : [null, 0];
    const [pm, pw] = vw(a.palm, a.palmW, b.palm, b.palmW), [dr, dw] = vw(a.dir, a.dirW, b.dir, b.dirW);
    return { mix: [a, b, u], T: a.T.clone().lerp(b.T, u), kind: u < .5 ? a.kind : b.kind, pole: a.pole.clone().lerp(b.pole, u), palm: pm, palmW: pw, dir: dr, dirW: dw,
      bar: u < .5 ? a.bar : b.bar, spread: u < .5 ? a.spread : b.spread, kinds: [[a.kind, a.bar, 1 - u], [b.kind, b.bar, u]] }; }
  if (h.bar) { const bar = barOf(h.bar); return { ...base, kind: h.kind || 'grip', T: onSeg(bar.a, bar.b, h.p ? A3(h.p) : sh0), palmT: true, bar }; }
  if (h.grip) return { ...base, T: A3(h.grip), palmT: true };
  if (h.head) { const a = h.head; return { ...base, T: Hc.clone().addScaledVector(Fh, a[0] * R).addScaledVector(Lh, sg * a[1] * R).addScaledVector(Uh, a[2] * R), palmT: true }; }
  if (h.chest) { const a = h.chest; return { ...base, T: N.clone().addScaledVector(Fc, a[0]).addScaledVector(Lc, sg * a[1]).addScaledVector(Tup, a[2]), palmT: true }; }
  if (h.aim) { const d = A3(h.aim).sub(sh0).normalize(); return { ...base, T: sh0.clone().addScaledVector(d, AL * (h.reach ?? .97)), palmT: false, straight: true }; }
  if (h.p) return { ...base, T: A3(h.p), palmT: false };
  const a = h.a || [.07, .17, -1.05]; return { ...base, T: sh0.clone().addScaledVector(Fc, a[0] * AL).addScaledVector(Lc, sg * a[1] * AL).addScaledVector(Dn, a[2] * AL), palmT: false };
}
export function solve(G, S) {
  const yaw = S.yaw || 0, F = v3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = v3().crossVectors(Y, F), pos = A3(S.pos || [0, 0, 0]);
  const hipY = S.hipY ?? standY(G) * (S.crouch ?? 1), off = S.hipOff || [0, 0];
  const P = pos.clone().addScaledVector(F, off[0]).addScaledVector(Lv, off[1]).addScaledVector(Y, hipY + (S.bob || 0));
  const lean = S.lean || 0, roll = S.roll || 0, tw = S.twist || 0;
  const Tup = v3().addScaledVector(Y, Math.cos(lean) * Math.cos(roll)).addScaledVector(F, Math.sin(lean)).addScaledVector(Lv, Math.sin(roll) * Math.cos(lean)).normalize();
  const Fc0 = F.clone().multiplyScalar(Math.cos(tw)).addScaledVector(Lv, Math.sin(tw)), Lc = v3().crossVectors(Tup, Fc0).normalize(), Fc = v3().crossVectors(Lc, Tup).normalize();
  const Pup = Y.clone().lerp(Tup, S.spine ?? .3).normalize(), Mid = P.clone().addScaledVector(Pup, G.TL * .45), N = Mid.clone().addScaledVector(Tup, G.TL * .55), Hup0 = Tup.clone().lerp(Y, .55).normalize();
  let Lh = v3().crossVectors(Hup0, Fc).normalize(), Fh = v3().crossVectors(Lh, Hup0).normalize();
  const hd = S.head || {}; let hy = hd.yaw || 0, hp = hd.pitch || 0;
  if (S.lookAt) { const d = A3(S.lookAt).sub(N.clone().addScaledVector(Hup0, G.R * G.neck)), x = d.dot(Fh), y = d.dot(Lh), z = d.dot(Hup0); hy += clamp(Math.atan2(y, x), -1.25, 1.25); hp += clamp(Math.atan2(z, Math.hypot(x, y)), -.42, .6); }
  Fh = Fh.clone().multiplyScalar(Math.cos(hy)).addScaledVector(Lh, Math.sin(hy)); Lh = v3().crossVectors(Hup0, Fh).normalize();
  let Uh = Hup0.clone().multiplyScalar(Math.cos(hp)).addScaledVector(Fh, -Math.sin(hp)); Fh = Fh.clone().multiplyScalar(Math.cos(hp)).addScaledVector(Hup0, Math.sin(hp));
  const ht = hd.tilt || 0; Uh = Uh.clone().multiplyScalar(Math.cos(ht)).addScaledVector(Lh, Math.sin(ht)).normalize(); Lh = v3().crossVectors(Uh, Fh).normalize();
  const Hc = N.clone().addScaledVector(Uh, G.R * G.neck), AL = G.ua + G.fa, Dn = Y.clone().multiplyScalar(.7).addScaledVector(Tup, .3).normalize();
  const J = { P, N, Mid, Pup, Hc, F, Lv, Fc, Lc, Tup, Fh, Lh, Uh, pos };
  for (const [k, sg] of [['L', 1], ['R', -1]]) {
    const sh0 = N.clone().addScaledVector(Tup, -G.shDrop).addScaledVector(Lc, sg * G.shW), hip = P.clone().addScaledVector(Lv, sg * G.hipW);
    // leg: ankle from the plant point and roll (or directly f.ank), knee towards the pole
    const f = (S.feet && S.feet[k]) || {}, pit = f.pitch || 0;
    const fd = f.yaw != null ? v3(Math.cos(f.yaw), 0, Math.sin(f.yaw)) : F.clone().multiplyScalar(Math.cos(.24)).addScaledVector(Lv, sg * Math.sin(.24));
    const ank = f.ank ? A3(f.ank) : footAnkle(G, f.p ? A3(f.p) : pos.clone().addScaledVector(Lv, sg * (G.hipW + .04)), fd, pit).addScaledVector(Y, f.lift || 0);
    const kp = f.pole ? A3(f.pole) : F.clone().addScaledVector(Lv, sg * .22).addScaledVector(Y, .08), leg = ik2(hip, ank, G.th, G.sh, kp);
    // arm: target → the shoulder lifts / moves forward depending on the target direction → wrist (palm target: wrist set back along the forearm, two passes; wrist target: soft reach) → IK.
    // Blend mix [A, B, u]: each end is solved to its own wrist and the wrist travels on an arc around the shoulder (not on a straight line through it, so the elbow does not flip).
    const R = handTarget(G, J, sg, (S.hands && S.hands[k]) || {}, sh0, AL, Dn);
    const shOf = T => { const dT = T.clone().sub(sh0), elv = clamp(dT.dot(Tup) / AL, -1, 1.2), fw = clamp(dT.dot(Fc) / AL, -1, 1);
      return sh0.clone().addScaledVector(Tup, G.shRise * sst(-.15, .85, elv)).addScaledVector(Fc, G.shFwd * fw).addScaledVector(Lc, -sg * G.shRise * .3 * sst(.3, 1, elv)); };
    const armOf = r => {
      if (r.mix) { const [ra, rb, u] = r.mix, A = armOf(ra), B = armOf(rb), sh = A.sh.clone().lerp(B.sh, u), da = A.wr.clone().sub(A.sh), db = B.wr.clone().sub(B.sh), la = da.length(), lb = db.length();
        return { sh, wr: sh.clone().add(slerpV(da.multiplyScalar(1 / (la || 1)), db.multiplyScalar(1 / (lb || 1)), u).multiplyScalar(lerp(la, lb, u))), pole: A.pole.clone().lerp(B.pole, u) }; }
      const sh = shOf(r.T);
      if (r.palmT) { const off = G.handL * .42; let hx = r.T.clone().sub(sh).normalize(), q = ik2(sh, r.T.clone().addScaledVector(hx, -off), G.ua, G.fa, r.pole);
        hx = r.T.clone().sub(q.m).normalize(); q = ik2(sh, r.T.clone().addScaledVector(hx, -off), G.ua, G.fa, r.pole); return { sh, wr: q.e, pole: r.pole }; }
      const d = r.T.clone().sub(sh), D = d.length() || 1e-6, s0 = AL * (r.straight ? .985 : .93), m = AL * .995 - s0, Ds = D > s0 ? s0 + m * (1 - Math.exp(-(D - s0) / m)) : D;
      return { sh, wr: sh.clone().addScaledVector(d, Ds / D), pole: r.pole }; };
    const AR = armOf(R), sh = AR.sh, arm = ik2(sh, AR.wr, G.ua, G.fa, AR.pole);
    // palm frame: axis hx (wrist → fingertips), palm normal pn, thumb tb (mirrored by side)
    const hik = arm.e.clone().sub(arm.m).normalize(); let hx = hik.clone(); if (R.dir && R.dirW > 0) hx.lerp(R.dir.clone().normalize(), R.dirW).normalize();
    const gripK = R.kind === 'grip' && R.bar; if (gripK) { const bd = R.bar.b.clone().sub(R.bar.a).normalize(), q = hx.clone().addScaledVector(bd, -hx.dot(bd)); if (q.lengthSq() > .01) hx = q.normalize(); }
    let pn = R.kinds ? R.kinds.reduce((acc, [kd, br, w]) => acc.addScaledVector(palmDefault(kd, sg, J, hx, br).normalize(), w), v3()) : palmDefault(R.kind, sg, J, hx, R.bar).normalize();
    if (R.palm && R.palmW > 0) pn.lerp(R.palm.clone().normalize(), R.palmW); pn.addScaledVector(hx, -pn.dot(hx)); if (pn.lengthSq() < 1e-6) { pn = Lc.clone().multiplyScalar(-sg); pn.addScaledVector(hx, -pn.dot(hx)); } pn.normalize();
    const tb = v3().crossVectors(pn, hx).multiplyScalar(sg).normalize(), pa = arm.e.clone().addScaledVector(gripK ? hik : hx, G.handL * .42), hw = gripK ? pa.clone().addScaledVector(hx, -G.handL * .42) : arm.e.clone();
    Object.assign(J, { ['sh' + k]: sh, ['el' + k]: arm.m, ['ha' + k]: arm.e, ['hw' + k]: hw, ['pa' + k]: pa, ['hd' + k]: hx, ['hn' + k]: pn, ['ht' + k]: tb, ['hk' + k]: R.kind, ['hb' + k]: R.bar || null, ['hs' + k]: R.spread,
      ['hip' + k]: hip, ['kn' + k]: leg.m, ['an' + k]: leg.e, ['fd' + k]: fd, ['fp' + k]: pit });
  }
  return J;
}

// ── face: always a frontal drawing in the centre of the circle, large features ──
// unit = head radius R, y up. Eye = flat thick lid (width .40 R) with a black half-oval below it; wide = bulging ring with a dot; squint = closed arcs; pinch = "> <".
const E0 = { open: .8, wide: 0, lidTilt: 0, squint: 0, pinch: 0, blink: 0, lookX: 0, lookY: 0, cross: 0, browA: 0, browY: 0, browTilt: 0, browAsym: 0, mw: .13, smile: .15, mopen: 0, teeth: 0, tongue: 0, mouthX: 0, sweat: 0, puff: 0 };
export const EX = {
  calm: {}, deadpan: { open: .55, smile: 0, mw: .11 },
  smile: { smile: .85, mw: .2 },
  grin: { open: .75, smile: 1, mopen: .5, teeth: 1, mw: .27 },
  proud: { open: .5, browA: 1, browY: .05, browTilt: -.15, smile: .9, mw: .19, mouthX: .4 },
  smug: { open: .42, browA: 1, browAsym: .9, smile: .8, mouthX: .9, mw: .15 },
  laugh: { squint: 1, browA: 1, browY: .08, browTilt: -.25, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 },
  surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 },
  worry: { wide: .9, cross: .3, browA: 1, browY: .1, browTilt: -.75, smile: -.75, mw: .13, sweat: 1 },
  scared: { wide: 1, browA: 1, browY: .14, browTilt: -.8, smile: -.3, mopen: .5, teeth: 2, mw: .25, sweat: 1 },
  angry: { open: .7, lidTilt: .95, browA: 1, browTilt: .95, browY: -.07, smile: -.85, mw: .15 },
  yell: { open: .9, lidTilt: .6, browA: 1, browTilt: .8, browY: -.04, smile: -.2, mopen: 1, teeth: 1, tongue: 1, mw: .27 },
  effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, browY: -.05, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 },
  strain: { pinch: 1, browA: 1, browTilt: .9, browY: -.08, smile: -.2, mopen: .5, teeth: 2, mw: .26, sweat: 1 },
  puff: { open: .55, browA: 1, browTilt: -.3, browY: .06, smile: 0, mopen: .34, mw: .075, puff: 1, sweat: .5 },
  tired: { open: .28, browA: 1, browTilt: -.5, browY: .02, smile: -.45, mopen: .2, tongue: 1, mw: .1, sweat: 1 },
  think: { open: .7, lookX: .9, lookY: .7, browA: 1, browAsym: .9, smile: -.1, mw: .09, mouthX: -.7 },
  gulp: { wide: .8, lookY: -.6, browA: 1, browTilt: -.6, browY: .08, smile: -.5, mw: .07, sweat: 1 },
};
export const expr = e => ({ ...E0, ...(typeof e === 'string' ? EX[e] || {} : e || {}) });
export const mixE = (A, B, u) => { const o = {}; for (const k in E0) o[k] = lerp(A[k] ?? E0[k], B[k] ?? E0[k], u); return o; };
const BROW = ['browA', 'browY', 'browTilt', 'browAsym'], MOUTH = ['mw', 'smile', 'mopen', 'teeth', 'tongue', 'mouthX', 'puff'], EYE = ['open', 'wide', 'lidTilt', 'squint', 'pinch', 'lookX', 'lookY', 'cross', 'sweat'];
export const blink = (t, seed = 1, every = 2.1) => { const n = Math.floor(t / every), t0 = (n + .2 + .6 * hash(n * 7.3 + seed)) * every; return bump(t, t0, t0 + .11); };
// exprTrack([[t, 'name' | {…}, duration = .2], …]) → t → { E, sq }. An expression change takes 2–8 frames: brows first, then mouth; the eye shape switches during a blink; the head pops.
export function exprTrack(keys, seed = 1) {
  const K = keys.map(k => ({ t: k[0], E: expr(k[1]), d: k[2] ?? .2 }));
  return t => { let i = 0; while (i < K.length - 1 && t >= K[i + 1].t) i++;
    const B = K[i].E, A = i ? K[i - 1].E : B, u = i ? clamp((t - K[i].t) / K[i].d) : 1, E = { ...B }; let sq = 1;
    if (u < 1) { const hard = Math.abs(A.wide - B.wide) > .4 || Math.abs(A.squint - B.squint) > .5 || Math.abs(A.pinch - B.pinch) > .5, ub = sst(0, .5, u), um = sst(.3, 1, u), ue = hard ? (u < .45 ? 0 : 1) : sst(.15, .8, u);
      for (const k of BROW) E[k] = lerp(A[k], B[k], ub); for (const k of MOUTH) E[k] = lerp(A[k], B[k], um); for (const k of EYE) E[k] = lerp(A[k], B[k], ue);
      if (hard) E.blink = bump(u, .2, .7); sq = 1 - .07 * bump(u, .05, .5) + .04 * bump(u, .5, .95); }
    if (E.squint < .8 && E.pinch < .5) E.blink = Math.max(E.blink || 0, blink(t, seed)); return { E, sq }; };
}
// speech: a new mouth shape every 2 frames (typically 4–13 changes per second); on = 0–1
export const talkE = (t, on = 1, seed = 0) => { const n = Math.floor(t * 15), h = hash(n * 3.7 + seed), sh = [[.55, .16, 0], [.9, .22, 1], [.25, .08, 0], [.7, .26, 1], [.4, .12, 0], [1, .2, 1]][Math.floor(h * 6)]; return on > .5 ? { mopen: sh[0], mw: sh[1], teeth: sh[2] } : {}; };

function drawFace(c, E, def) {
  if (def.browMin && E.browA < def.browMin) E = { ...E, browA: def.browMin };
  const LW = .058, eyeX = def.eyeX ?? .29, ey = def.eyeY ?? -.1, es = def.eyeS || 1.06; c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = OUT;
  for (const sg of [-1, 1]) { const x = sg * eyeX, yl = ey + .1;
    if (E.blink > .55) { c.beginPath(); c.moveTo(x - .17, ey + .03); c.lineTo(x + .17, ey + .03); c.lineWidth = LW; c.stroke(); }
    else if (E.pinch > .5) { c.beginPath(); c.moveTo(x + sg * .16, ey + .16); c.lineTo(x - sg * .11, ey + .02); c.lineTo(x + sg * .16, ey - .12); c.lineWidth = LW * 1.05; c.stroke(); }
    else if (E.squint > .85) { c.beginPath(); c.moveTo(x - .17, ey - .06); c.quadraticCurveTo(x, ey + .2, x + .17, ey - .06); c.lineWidth = LW * 1.05; c.stroke(); }
    else if (E.wide > .5) { const rr = .2 * (.8 + .2 * E.wide) * es; c.beginPath(); c.arc(x, ey + .02, rr, 0, TAU); c.fillStyle = '#fff'; c.fill(); c.lineWidth = LW * .9; c.stroke();
      c.beginPath(); c.arc(x + E.lookX * .08 - sg * E.cross * .07, ey + .02 + E.lookY * .07, .058, 0, TAU); c.fillStyle = OUT; c.fill(); }
    else { const a = E.lidTilt * .1, xi = x - sg * .2, xo = x + sg * .2, yi = yl - a, yo = yl + a, op = Math.max(.12, E.open) * (1 - .55 * E.squint);
      c.save(); c.beginPath(); c.moveTo(xi, yi); c.lineTo(xo, yo); c.lineTo(xo, yl - 1); c.lineTo(xi, yl - 1); c.closePath(); c.clip();
      c.beginPath(); c.ellipse(x + E.lookX * .075, (yi + yo) / 2 + E.lookY * .02, .112 * es, .235 * op * es, 0, 0, TAU); c.fillStyle = OUT; c.fill(); c.restore();
      c.beginPath(); c.moveTo(xi, yi); c.lineTo(xo, yo); c.lineWidth = LW; c.stroke(); }
    if (E.browA > .03) { c.save(); c.globalAlpha *= clamp(E.browA); const yb = ey + .37 + E.browY + E.browAsym * sg * .07, yi = yb - E.browTilt * .1, yo = yb + E.browTilt * .06;
      c.beginPath(); c.moveTo(x - sg * .17, yi); c.quadraticCurveTo(x, (yi + yo) / 2 + .03, x + sg * .2, yo); c.lineWidth = .078; c.strokeStyle = def.brow || OUT; c.stroke(); c.restore(); c.strokeStyle = OUT; }
  }
  const drop = (x, y, k) => { c.save(); c.globalAlpha *= clamp(k); c.translate(x, y); c.rotate(-.45); c.beginPath(); c.moveTo(0, .11); c.quadraticCurveTo(.075, -.02, 0, -.075); c.quadraticCurveTo(-.075, -.02, 0, .11); c.fillStyle = '#bfe3f7'; c.fill(); c.lineWidth = .028; c.stroke(); c.restore(); };
  if (E.sweat > .05) { drop(.66, .46, E.sweat); if (E.sweat > .75) drop(.78, .2, E.sweat * .8); }
  const mx = E.mouthX * .09, my = def.mouthY ?? -.52, w = E.mw, s = E.smile, o = clamp(E.mopen), sm = E.mouthX;
  if (o < .08) { const yl = my + s * .05 - sm * .05, yr = my + s * .05 + sm * .07; c.beginPath(); c.moveTo(mx - w, yl); c.quadraticCurveTo(mx, my - s * .14, mx + w, yr); c.lineWidth = LW; c.stroke();
    if (Math.abs(sm) > .5) { const e = sm > 0 ? 1 : -1, xe = mx + e * w, ye = sm > 0 ? yr : yl; c.beginPath(); c.moveTo(xe - e * .01, ye + .05); c.lineTo(xe + e * .03, ye - .03); c.lineWidth = LW * .8; c.stroke(); } }
  else { const P = () => { c.beginPath(); if (s > .4) { const d = o * .36 + .06; c.moveTo(mx - w, my + .05); c.quadraticCurveTo(mx, my + .02, mx + w, my + .05); c.bezierCurveTo(mx + w * .95, my - d * 1.3, mx - w * .95, my - d * 1.3, mx - w, my + .05); }
        else c.ellipse(mx, my - o * .13, w, Math.max(.05, o * .21), 0, 0, TAU); c.closePath(); };
    P(); c.fillStyle = '#4a1826'; c.fill(); c.save(); c.clip();
    if (E.teeth > 1.5) { c.fillStyle = '#fbfaf5'; c.fillRect(mx - w - .05, my - .6, 2 * w + .1, .8); c.lineWidth = .028; c.beginPath(); for (let x = mx - w + w / 2.4; x < mx + w; x += w / 2.4) { c.moveTo(x, my + .1); c.lineTo(x, my - .6); } c.moveTo(mx - w, my - o * .13 - (s > .4 ? .03 : 0)); c.lineTo(mx + w, my - o * .13 - (s > .4 ? .03 : 0)); c.stroke(); }
    else { if (E.tongue > .5) { c.beginPath(); c.ellipse(mx, my - (s > .4 ? o * .4 + .04 : o * .3), w * .6, Math.max(.05, o * .17), 0, 0, TAU); c.fillStyle = '#e2707c'; c.fill(); }
      if (E.teeth > .5) { c.fillStyle = '#fbfaf5'; c.fillRect(mx - w, my - .055 - (s > .4 ? 0 : o * .02), 2 * w, .1 + (s > .4 ? 0 : .02)); } }
    c.restore(); P(); c.lineWidth = LW * .9; c.stroke(); }
  if (E.puff > .5) for (const sg of [-1, 1]) { c.beginPath(); c.arc(sg * .5, my + .06, .11, sg > 0 ? -1.1 : Math.PI - 1.1 + .0, sg > 0 ? 1.1 : Math.PI + 1.1); c.lineWidth = LW * .7; c.stroke(); }
  def.face?.(c, E, o);
}

// ── card material: exact canvas colours + received sun shadow (sample shifted towards the sun so the figure's own bodies do not shade it) ──
function cardMat(ctx, map) {
  const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: map }, expo: ctx.U.expo, cut: { value: .5 }, tint: { value: new THREE.Color(1, 1, 1) },
      zMap: { value: null }, zR: { value: 1.2 }, shMap: { value: null }, shMat: { value: new THREE.Matrix4() }, shOn: { value: 0 }, shBias: { value: .42 }, shTex: { value: 1 / 4096 }, sunW: { value: v3(0, 1, 0) }, shCol: { value: new THREE.Color(.64, .67, .90) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vW; varying float vVz; void main(){ vUv = uv; vec4 wp = modelMatrix * vec4(position, 1.); vW = wp.xyz; vec4 vp = viewMatrix * wp; vVz = vp.z; gl_Position = projectionMatrix * vp; }',
    fragmentShader: `#include <packing>
      uniform sampler2D map, shMap, zMap; uniform mat4 shMat, projectionMatrix; uniform float expo, cut, shOn, shBias, shTex, zR; uniform vec3 tint, sunW, shCol; varying vec2 vUv; varying vec3 vW; varying float vVz;
      float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec4 t = texture2D(map, vUv); if (t.a < cut) discard; vec3 c = t.rgb * tint; float lit = 1.;
        float nz = vVz - (texture2D(zMap, vUv).r - .50196) * 2. * zR; nz = min(nz, -.05); gl_FragDepth = ((projectionMatrix[2][2] * nz + projectionMatrix[3][2]) / (-nz)) * .5 + .5;
        vec3 wq = cameraPosition + (vW - cameraPosition) * (nz / vVz);
        if (shOn > .5) { vec4 sc = shMat * vec4(wq + sunW * shBias, 1.); sc.xyz /= sc.w;
          if (sc.x > 0. && sc.x < 1. && sc.y > 0. && sc.y < 1. && sc.z < 1.) { float a = rnd(gl_FragCoord.xy) * 6.2831853, s = 0.;
            for (int i = 0; i < 12; i++) { float r = sqrt((float(i) + .5) / 12.) * 5.5 * shTex, an = a + float(i) * 2.39996; s += step(sc.z - .0006, unpackRGBAToDepth(texture2D(shMap, sc.xy + vec2(cos(an), sin(an)) * r))); }
            lit = s / 12.; } }
        c *= mix(shCol, vec3(1.), lit); c = min(c, vec3(.972)); gl_FragColor = vec4(-log(1. - c) / expo, 0.); }` });
  m.map = map; m.alphaTest = .5; return m;
}

// ── puppet ──
export function make(ctx, def, o = {}) {
  const G = { ...G0, ...(def.G || {}) }, cv = document.createElement('canvas'), c = cv.getContext('2d'), CW = o.cw || 3.0, CH = o.ch || 3.6, CY = .3;
  cv.width = 64; cv.height = 64; let ppm = 0;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  const cvz = document.createElement('canvas'), cz = cvz.getContext('2d'), texZ = new THREE.CanvasTexture(cvz); texZ.minFilter = texZ.magFilter = THREE.LinearFilter; texZ.generateMipmaps = false; const ZR = 1.2;
  const mat = cardMat(ctx, tex); mat.uniforms.zMap.value = texZ; const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CW, CH), mat); mesh.frustumCulled = false; mesh.name = 'figure:' + (def.name || '?'); ctx.scene.add(mesh);
  mesh.onBeforeRender = () => { const sh = ctx.sun.shadow, u = mat.uniforms; if (sh.map && ctx.sun.castShadow && o.receive !== false) { u.shMap.value = sh.map.texture; u.shMat.value.copy(sh.matrix); u.shOn.value = 1; u.shTex.value = 1 / sh.mapSize.x; u.sunW.value.copy(ctx.sunDir); } else u.shOn.value = 0; };
  // bodies that cast the shadow (invisible: they write neither colour nor depth)
  const pm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), sph = new THREE.SphereGeometry(1, 16, 10), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const prox = new THREE.Group(); ctx.scene.add(prox); const pmk = g => { const m = new THREE.Mesh(g, pm); m.castShadow = true; m.frustumCulled = false; prox.add(m); return m; };
  const pHead = pmk(sph), pBody = pmk(sph), pHat = pmk(cyl), pL = Array.from({ length: 8 }, () => pmk(cyl)), pF = [pmk(sph), pmk(sph)], pH = [pmk(sph), pmk(sph)], qY = new THREE.Quaternion();
  const seg = (m, a, b, rad) => { const d = b.clone().sub(a), l = d.length() || 1e-4; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(Y, d.multiplyScalar(1 / l)); m.scale.set(rad, l, rad); };
  const api = { mesh, prox, G, J: null, def };

  api.draw = (S, opt = {}) => {
    const cam = opt.cam || ctx.camera, sunW = opt.sun || ctx.sunDir, J = solve(G, S); api.J = J; const on = S.on !== false; mesh.visible = on; prox.visible = on && o.cast !== false; if (!on) return api;
    cam.updateMatrixWorld(); const e = cam.matrixWorld.elements, r = v3(e[0], e[1], e[2]), u = v3(e[4], e[5], e[6]), f = v3(-e[8], -e[9], -e[10]), cp = v3(e[12], e[13], e[14]);
    const dA = J.P.clone().sub(cp).dot(f); if (dA < .25) { mesh.visible = false; return api; }
    const a0 = J.P.clone().sub(cp), ax0 = a0.dot(r), ay0 = a0.dot(u);
    const pr = p => { const d = p.clone().sub(cp), dz = Math.max(.15, d.dot(f)), s = dA / dz; return { x: d.dot(r) * s - ax0, y: d.dot(u) * s - ay0, s, z: dz }; };
    mesh.position.copy(J.P).addScaledVector(u, CY); mesh.quaternion.copy(cam.quaternion); mesh.updateMatrixWorld();
    // canvas resolution by on-screen size (in steps, so the texture is not rebuilt every frame)
    const pxm = ctx.H * (ctx.S || 1) / (2 * Math.tan(cam.fov * Math.PI / 360) * dA), want = clamp(pxm * 1.2, 150, (o.maxPx || 4096) / CH), q = 150 * Math.pow(1.3, Math.ceil(Math.log(want / 150) / Math.log(1.3)));
    const np = Math.min(q, (o.maxPx || 4096) / CH); if (np !== ppm) { ppm = np; cv.width = Math.round(CW * ppm); cv.height = Math.round(CH * ppm); tex.dispose(); cvz.width = Math.round(cv.width / 3); cvz.height = Math.round(cv.height / 3); texZ.dispose(); }
    cz.setTransform(1, 0, 0, 1, 0, 0); cz.fillStyle = 'rgb(128,128,128)'; cz.fillRect(0, 0, cvz.width, cvz.height); cz.setTransform(ppm / 3, 0, 0, -ppm / 3, CW / 2 * ppm / 3, (CH / 2 + CY) * ppm / 3); cz.lineCap = 'round'; cz.lineJoin = 'round';
    const zc = z => { const g = Math.round(clamp(.5 + (z - dA) / (2 * ZR)) * 255); return `rgb(${g},${g},${g})`; }, zline = (a, b, w, z) => { cz.beginPath(); cz.moveTo(a.x, a.y); cz.lineTo(b.x, b.y); cz.lineWidth = w; cz.strokeStyle = zc(z); cz.stroke(); };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(ppm, 0, 0, -ppm, CW / 2 * ppm, (CH / 2 + CY) * ppm); c.lineCap = 'round'; c.lineJoin = 'round';
    const l3 = [sunW.dot(r), sunW.dot(u), -sunW.dot(f)], Q = {}; for (const k of ['P', 'N', 'Hc', 'shL', 'shR', 'elL', 'elR', 'haL', 'haR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR']) Q[k] = pr(J[k]);
    const sB = Q.N.s * .5 + .5, ctxD = { c, cz, zc, G, J, Q, r, u, f, cp, pr, l3, S, def, t: opt.t || 0, ppm };

    // limb = noodle: straight sections and a rounded bend at the joint (fil = share of the shorter section taken by the arc)
    const limb = (a, m, b, w, col = OUT, fil = .4) => { const d1x = m.x - a.x, d1y = m.y - a.y, d2x = b.x - m.x, d2y = b.y - m.y, l1 = Math.hypot(d1x, d1y), l2 = Math.hypot(d2x, d2y);
      c.beginPath(); c.moveTo(a.x, a.y); if (l1 < 1e-5 || l2 < 1e-5) c.lineTo(b.x, b.y); else { const fl = Math.min(l1, l2) * fil; c.lineTo(m.x - d1x / l1 * fl, m.y - d1y / l1 * fl); c.quadraticCurveTo(m.x, m.y, m.x + d2x / l2 * fl, m.y + d2y / l2 * fl); c.lineTo(b.x, b.y); }
      c.lineWidth = w; c.strokeStyle = col; c.stroke(); zline(a, m, w * 2, (a.z + m.z) / 2); zline(m, b, w * 2, (m.z + b.z) / 2); };
    ctxD.zline = zline;
    const shoe = k => { const an = J['an' + k], fd = J['fd' + k], pit = J['fp' + k], A = pr(an), T = pr(an.clone().addScaledVector(fd, G.foot * Math.cos(pit)).addScaledVector(Y, -G.ankle * .55 - Math.sin(pit) * G.foot * .5)), w = G.wLimb * 1.08 * A.s;
      zline(A, T, w * 2.4, A.z); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(T.x, T.y); c.lineWidth = w; c.strokeStyle = def.legCol || OUT; c.stroke(); };
    const leg = k => { limb(Q['hip' + k], Q['kn' + k], Q['an' + k], G.wLimb * Q['kn' + k].s, def.legCol || OUT, .3); if (def.boot) drawBoot(ctxD, k); else shoe(k); };
    const arm = k => { limb(Q['sh' + k], Q['el' + k], Q['ha' + k], G.wLimb * Q['el' + k].s, def.armCol || OUT, .4); drawHand(ctxD, k); };

    // order: farther limbs behind the body; a palm in front of the face (salute, hat) only after the head
    const zMid = (Q.N.z + Q.P.z) / 2, armZ = k => (Q['el' + k].z + Q['ha' + k].z) / 2, back = ['L', 'R'].filter(k => armZ(k) > zMid + .03), front = ['L', 'R'].filter(k => !back.includes(k));
    const late = front.filter(k => { const p = pr(J['pa' + k]); return p.z < Q.Hc.z - G.R * .25 && Math.hypot(p.x - Q.Hc.x, p.y - Q.Hc.y) < G.R * Q.Hc.s * 1.7; });
    back.sort((a, b) => armZ(b) - armZ(a)).forEach(arm);
    (Q.anL.z + Q.knL.z > Q.anR.z + Q.knR.z ? ['L', 'R'] : ['R', 'L']).forEach(leg);
    drawBody(ctxD, sB);
    front.filter(k => !late.includes(k)).sort((a, b) => armZ(b) - armZ(a)).forEach(arm);
    drawHead(ctxD);
    late.forEach(arm);
    tex.needsUpdate = true; texZ.needsUpdate = true;

    // shadow bodies
    pHead.position.copy(J.Hc); pHead.scale.setScalar(G.R); pBody.position.copy(J.P).addScaledVector(J.Tup, G.TL * .5); pBody.quaternion.setFromUnitVectors(Y, J.Tup); pBody.scale.set(G.BW * (def.bodyW || 1) * .9, G.TL * .64, G.BW * (def.bodyW || 1) * .9);
    const hh = def.hat; pHat.visible = !!hh && !S.hatOff; if (hh) { const e0 = hh.e0 + (S.hatUp || 0); seg(pHat, J.Hc.clone().addScaledVector(J.Uh, G.R * e0), J.Hc.clone().addScaledVector(J.Uh, G.R * (e0 + hh.h)), G.R * hh.r0); }
    ['L', 'R'].forEach((k, i) => { seg(pL[i * 4], J['sh' + k], J['el' + k], .03); seg(pL[i * 4 + 1], J['el' + k], J['ha' + k], .032); seg(pL[i * 4 + 2], J['hip' + k], J['kn' + k], .034); seg(pL[i * 4 + 3], J['kn' + k], J['an' + k], .034);
      const p = J['fp' + k], fd = J['fd' + k].clone().multiplyScalar(Math.cos(p)).addScaledVector(Y, -Math.sin(p)), K = G.bootK || 1;
      pF[i].position.copy(J['an' + k]).addScaledVector(fd, def.boot ? .045 * K : .04).addScaledVector(Y, def.boot ? -.025 * K : 0); pF[i].scale.set(def.boot ? .095 * K : .06, def.boot ? .045 * K : .028, def.boot ? .04 * K : .03); pF[i].quaternion.setFromUnitVectors(v3(1, 0, 0), fd);
      const hv = (def.mitten || def.glove) && J['hk' + k] !== 'pocket'; pH[i].visible = !!hv; if (hv) { pH[i].position.copy(J['pa' + k]); pH[i].scale.setScalar(G.handW * .5); } });
    return api;
  };
  api.grip = k => api.J && api.J['ha' + k].clone();
  api.palm = k => api.J && api.J['pa' + k].clone();
  api.dispose = () => { ctx.scene.remove(mesh, prox); tex.dispose(); mat.dispose(); };
  return api;
}

// ── body: a "bell" (narrower at the top, wider at the bottom, rounded hem) that bends with the spine (hips → middle → neck); costume drawn on a cylinder ──
const wpOf = def => { const top = def.top ?? .78, fl = def.flare ?? 1; return v => lerp(fl, top, sst(.1, .95, v)) * Math.pow(Math.min(1, v / .13), .5) * Math.pow(Math.min(1, (1 - v) / .07), .5); };
function drawBody(D, s) {
  const { c, G, J, pr, r, u, f, l3, def } = D, b = pr(J.P.clone().addScaledVector(J.Pup, -.13)), t = pr(J.N.clone().addScaledVector(J.Tup, .03)), m = pr(J.Mid);
  const dx = t.x - b.x, dy = t.y - b.y, Lb = Math.hypot(dx, dy) || 1e-6, ay = [dx / Lb, dy / Lb], ax = [ay[1], -ay[0]], W = G.BW * s * (def.bodyW || 1), wp = def.wp || wpOf(def);
  const vm = clamp(((m.x - b.x) * ay[0] + (m.y - b.y) * ay[1]) / Lb, .25, .75), B0 = clamp(((m.x - b.x) * ax[0] + (m.y - b.y) * ax[1]) / Math.sin(Math.PI * vm), -.6 * W, .6 * W), bx = v => B0 * Math.sin(Math.PI * clamp(v));
  const X2 = r.clone().multiplyScalar(ax[0]).addScaledVector(u, ax[1]), Y2 = r.clone().multiplyScalar(ay[0]).addScaledVector(u, ay[1]);
  const dir = ph => J.Fc.clone().multiplyScalar(Math.cos(ph)).addScaledVector(J.Lc, Math.sin(ph));
  const B = { c, W, L: Lb, wp, bx, wOut: G.wOut, lx: l3[0] * ax[0] + l3[1] * ax[1], ly: l3[0] * ay[0] + l3[1] * ay[1], lz: l3[2], lean: D.S.lean || 0, t: D.t,
    X: ph => dir(ph).dot(X2), K: ph => -dir(ph).dot(f), Yb: ph => dir(ph).dot(Y2) };
  B.pt = (ph, v) => [bx(v) + W * wp(v) * B.X(ph), v * Lb + W * wp(v) * B.Yb(ph) * .9];
  B.egg = () => { c.beginPath(); const n = 36; for (let i = 0; i <= n; i++) { const v = i / n; c.lineTo(bx(v) + W * wp(v), v * Lb); } for (let i = n; i >= 0; i--) { const v = i / n; c.lineTo(bx(v) - W * wp(v), v * Lb); } c.closePath(); };
  B.ring = v => { const a = []; for (let i = 0; i < 64; i++) { const ph = i / 64 * TAU; if (B.K(ph) >= -.02) a.push(B.pt(ph, v)); } return a.sort((p, q) => p[0] - q[0]); };
  B.band = (v0, v1, col) => { const lo = B.ring(v0), hi = B.ring(v1).reverse(), E = W * 1.6 + Math.abs(B0); c.beginPath(); c.moveTo(-E, lo[0][1]); lo.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(E, lo[lo.length - 1][1]); c.lineTo(E, hi[0][1]); hi.forEach(p => c.lineTo(p[0], p[1])); c.lineTo(-E, hi[hi.length - 1][1]); c.closePath(); c.fillStyle = col; c.fill(); };
  B.hline = (v, lw, col, p0 = -Math.PI, p1 = Math.PI) => { c.beginPath(); let pen = false; for (let i = 0; i <= 48; i++) { const ph = lerp(p0, p1, i / 48); if (B.K(ph) > 0) { const p = B.pt(ph, v); pen ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); pen = true; } else pen = false; } c.lineWidth = lw; c.strokeStyle = col; c.stroke(); };
  B.vline = (ph, v0, v1, lw, col) => { const k = B.K(ph); if (k < .04) return; c.beginPath(); for (let i = 0; i <= 14; i++) { const p = B.pt(ph, lerp(v0, v1, i / 14)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.lineWidth = lw * (.4 + .6 * k); c.strokeStyle = col; c.stroke(); };
  B.panel = (p0, p1, v0, v1, col, n = 16) => { const a = []; for (let i = 0; i <= n; i++) { const ph = lerp(p0, p1, i / n); if (B.K(ph) > -.05) a.push(ph); } if (a.length < 2) return; c.beginPath(); for (let j = 0; j <= 6; j++) a.forEach((ph, i) => { if (j && j < 6 && i && i < a.length - 1) return; }); 
    const vs = [0, .25, .5, .75, 1].map(q => lerp(v0, v1, q)); a.forEach((ph, i) => { const p = B.pt(ph, v0); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); vs.forEach(v => { const p = B.pt(a[a.length - 1], v); c.lineTo(p[0], p[1]); }); a.slice().reverse().forEach(ph => { const p = B.pt(ph, v1); c.lineTo(p[0], p[1]); }); vs.slice().reverse().forEach(v => { const p = B.pt(a[0], v); c.lineTo(p[0], p[1]); }); c.closePath(); c.fillStyle = col; c.fill(); };
  B.poly = (pts, col, stroke, lw) => { if (pts.every(p => B.K(p[0]) < .02) || pts.filter(p => B.K(p[0]) < -.3).length > pts.length / 2) return; c.beginPath(); pts.forEach((p, i) => { const q = B.pt(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); if (col) { c.fillStyle = col; c.fill(); } if (stroke) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } };
  B.curve = (pts, lw, col) => { if (pts.some(p => B.K(p[0]) < 0)) return; c.beginPath(); pts.forEach((p, i) => { const q = B.pt(p[0], p[1]); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); };
  B.spot = (ph, v, fn) => { const k = B.K(ph); if (k < .1) return; const p = B.pt(ph, v); c.save(); c.translate(p[0], p[1]); c.scale(Math.max(.3, k), 1); fn(c, k); c.restore(); };

  const cz = D.cz; cz.save(); cz.transform(ax[0], ax[1], ay[0], ay[1], b.x, b.y); cz.beginPath(); for (let i = 0; i <= 16; i++) cz.lineTo(bx(i / 16) + W * 1.25 * wp(i / 16), i / 16 * Lb); for (let i = 16; i >= 0; i--) cz.lineTo(bx(i / 16) - W * 1.25 * wp(i / 16), i / 16 * Lb); cz.closePath(); cz.fillStyle = D.zc((D.Q.P.z + D.Q.N.z) / 2); cz.fill(); cz.lineWidth = .05; cz.strokeStyle = cz.fillStyle; cz.stroke(); cz.restore();
  c.save(); c.transform(ax[0], ax[1], ay[0], ay[1], b.x, b.y);
  B.egg(); c.fillStyle = def.base || '#e9e4d8'; c.fill(); c.save(); c.clip();
  def.costume?.(B);
  // scene light on the cloth (subtle, so the clothing stays flat-looking): cooler on the side away from the sun, warm rim towards the sun, shadow under the head, two folds at the bend
  const E = W * 1.7 + Math.abs(B0), sd = Math.sign(B.lx) || 1, side = clamp(Math.abs(B.lx) * 1.25), g = c.createLinearGradient(-W * sd, 0, W * sd, 0);
  g.addColorStop(0, `rgba(40,34,90,${.34 * (.4 + .6 * side)})`); g.addColorStop(.5, 'rgba(40,34,90,0)'); g.addColorStop(.8, 'rgba(255,240,200,0)'); g.addColorStop(1, `rgba(255,240,200,${.2 * side})`); c.fillStyle = g; c.fillRect(-E, -.1, 2 * E, Lb + .2);
  if (B.lz < 0) { c.fillStyle = `rgba(40,34,90,${.2 * clamp(-B.lz)})`; c.fillRect(-E, -.1, 2 * E, Lb + .2); }
  const gh = c.createLinearGradient(0, Lb, 0, Lb * .7); gh.addColorStop(0, 'rgba(30,26,70,.4)'); gh.addColorStop(1, 'rgba(30,26,70,0)'); c.fillStyle = gh; c.fillRect(-E, Lb * .65, 2 * E, Lb * .45);
  const gb = c.createLinearGradient(0, 0, 0, Lb * .16); gb.addColorStop(0, 'rgba(30,26,70,.26)'); gb.addColorStop(1, 'rgba(30,26,70,0)'); c.fillStyle = gb; c.fillRect(-E, -.1, 2 * E, Lb * .26 + .1);
  if (Math.abs(B0) > .012) { const bs = Math.sign(B0); c.strokeStyle = 'rgba(26,20,56,.45)'; c.lineWidth = .01 * s; for (const [v, k] of [[.44, 1], [.52, .7]]) { const x0 = bx(v) - bs * W * wp(v); c.beginPath(); c.moveTo(x0, v * Lb); c.quadraticCurveTo(x0 + bs * W * .3 * k, (v - .025) * Lb, x0 + bs * W * .55 * k, (v + .01) * Lb); c.stroke(); } }
  B.egg(); const gr = c.createLinearGradient(-W * sd, 0, W * sd, 0); gr.addColorStop(.5, 'rgba(255,246,220,0)'); gr.addColorStop(1, `rgba(255,246,220,${.85 * clamp(side + .2)})`); c.strokeStyle = gr; c.lineWidth = G.wOut * 2.3 * s; c.stroke();
  c.restore(); B.egg(); c.lineWidth = G.wOut * 1.1 * s; c.lineJoin = 'round'; c.strokeStyle = OUT; c.stroke(); c.restore();
}

// ── head: white circle with a thick outline, soft lavender shadow on the side away from the sun, soft shadow under the headwear, cream rim towards the sun; frontal face, offset at most .2 R ──
function drawHead(D) {
  const { c, G, J, Q, r, u, f, l3, def, S } = D, h = Q.Hc, R = G.R * h.s, sq = S.sq ?? 1, p2 = v => [v.dot(r), v.dot(u)], up2 = p2(J.Uh), fz = -J.Fh.dot(f), roll = Math.atan2(-up2[0], up2[1]);
  const un = Math.hypot(up2[0], up2[1]) || 1, uy = [up2[0] / un, up2[1] / un], ux = [uy[1], -uy[0]], fx = clamp(J.Fh.dot(r), -1, 1), fy = clamp(J.Fh.dot(u), -1, 1), back = sst(-.3, -.65, fz);
  let lx = l3[0], ly = l3[1] + .2; const ll = Math.hypot(lx, ly) || 1; lx /= ll; ly /= ll;
  const Hd = { c, R, cx: h.x, cy: h.y, l2: [lx, ly], lz: l3[2], fz, fx, fy, up2, ux, uy, roll, back, el: clamp(-J.Uh.dot(f), -1, 1), wOut: G.wOut * h.s, t: D.t, def,
    P: (x, y) => [h.x + (ux[0] * x + uy[0] * y) * R, h.y + (ux[1] * x + uy[1] * y) * R],
    frame: fn => { c.save(); c.transform(ux[0] * R, ux[1] * R, uy[0] * R, uy[1] * R, h.x, h.y); fn(c); c.restore(); },   // draw in head axes (unit R, y towards the crown)
    ball: () => { c.beginPath(); c.arc(h.x, h.y, R, 0, TAU); } };
  // hair at the side of the head (call inside a circular clip): a sickle on side sg between heights y0…y1, thickness k; the far side grows when the head turns
  Hd.side = (sg, y0, y1, k, col) => Hd.frame(cc => { const ke = clamp(k - sg * fx * .55, .03, 1.2); cc.beginPath(); cc.rect(-1.3, y0, 2.6, y1 - y0); cc.clip(); cc.beginPath(); cc.rect(-2, -2, 4, 4); cc.arc(-sg * ke, 0, 1, 0, TAU, true); cc.fillStyle = col; cc.fill('evenodd'); });
  { const hz = D.zc(h.z), cz = D.cz; cz.beginPath(); cz.arc(h.x, h.y, R * 1.5, 0, TAU); cz.fillStyle = hz; cz.fill(); if (def.hat) { cz.beginPath(); cz.moveTo(h.x + up2[0] * R * def.hat.e0, h.y + up2[1] * R * def.hat.e0); cz.lineTo(h.x + up2[0] * R * (def.hat.e0 + def.hat.h), h.y + up2[1] * R * (def.hat.e0 + def.hat.h)); cz.lineWidth = R * def.hat.brim * 2.2; cz.strokeStyle = hz; cz.stroke(); } }
  c.save(); if (Math.abs(sq - 1) > .002) { c.translate(h.x, h.y - R * .9); c.rotate(roll); c.scale(1 / Math.sqrt(sq), sq); c.rotate(-roll); c.translate(-h.x, -(h.y - R * .9)); }
  def.hairBack?.(Hd);
  Hd.ball(); c.fillStyle = def.skin || SKIN; c.fill(); c.save(); c.clip();
  const gx = h.x + lx * R * .3, gy = h.y + ly * R * .3, g = c.createRadialGradient(gx, gy, R * .76, gx, gy, R * 1.36); g.addColorStop(0, 'rgba(206,196,236,0)'); g.addColorStop(.55, 'rgba(202,192,234,.5)'); g.addColorStop(1, 'rgba(190,180,228,.98)'); c.fillStyle = g; c.fillRect(h.x - R, h.y - R, 2 * R, 2 * R);
  if (def.hat || def.capShade) { const e0 = def.hat ? def.hat.e0 : (def.capShade || .5); c.save(); c.translate(h.x + uy[0] * R * (e0 - .02) - lx * R * .05, h.y + uy[1] * R * (e0 - .02) - ly * R * .1); c.rotate(roll); c.scale(1, .5); const gs = c.createRadialGradient(0, 0, R * .25, 0, 0, R * 1.2); gs.addColorStop(0, 'rgba(120,108,176,.6)'); gs.addColorStop(.6, 'rgba(120,108,176,.4)'); gs.addColorStop(1, 'rgba(120,108,176,0)'); c.fillStyle = gs; c.beginPath(); c.arc(0, 0, R * 1.2, 0, TAU); c.fill(); c.restore(); }
  def.hair?.(Hd);
  if (back > .02 && def.hairCol) { c.globalAlpha = back; c.fillStyle = def.hairCol; c.fillRect(h.x - R, h.y - R, 2 * R, 2 * R); c.globalAlpha = 1; }
  if (back < .98) { const fs = def.faceS || 1, kx = lerp(1, .9, Math.abs(fx)); c.save(); c.globalAlpha = 1 - back; c.transform(ux[0] * R * fs * kx, ux[1] * R * fs * kx, uy[0] * R * fs, uy[1] * R * fs, h.x + fx * R * .2, h.y + fy * R * .12 + uy[1] * R * (def.faceY || 0)); drawFace(c, S.E || E0, def); c.restore(); }
  c.restore();
  def.hairFront?.(Hd);
  c.save(); Hd.ball(); c.clip(); const la = Math.atan2(ly, lx); c.beginPath(); c.arc(h.x, h.y, R, la - 1.1, la + 1.1); c.lineWidth = Hd.wOut * 2.3; c.strokeStyle = RIM; c.globalAlpha = .9; c.stroke(); c.restore();
  Hd.ball(); c.lineWidth = Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke();
  def.hairTop?.(Hd);
  if (def.hat && !S.hatOff) drawHat(Hd, S.hatUp || S.hatTilt ? { ...def.hat, e0: def.hat.e0 + (S.hatUp || 0), tilt: (def.hat.tilt || 0) + (S.hatTilt || 0) } : def.hat);
  def.extra?.(Hd, S);
  c.restore();
}

// headwear: cylinder / dome on the head axis, roof as an ellipse. Sits on top, slightly crooked (tilt), and does not cover the face. Drawn with a slight view from below / above even for a level camera.
export function drawHat(Hd, o) {
  const { c, R, l2 } = Hd, ta = o.tilt || 0, ct = Math.cos(ta), st = Math.sin(ta), up2 = [Hd.up2[0] * ct - Hd.up2[1] * st, Hd.up2[0] * st + Hd.up2[1] * ct], el = Hd.el;
  const ang = Math.atan2(up2[1], up2[0]) - Math.PI / 2, mj = [Math.cos(ang), Math.sin(ang)], C = e => [Hd.cx + up2[0] * R * e, Hd.cy + up2[1] * R * e], k = Math.max(Math.abs(el), o.k ?? .17), top = el >= -.05;
  const ell = (e, rad, kk = k) => { const [x, y] = C(e); c.moveTo(x + mj[0] * rad * R, y + mj[1] * rad * R); c.ellipse(x, y, rad * R, rad * R * kk, ang, 0, TAU); };
  const quad = (e0, r0, e1, r1) => { const a = C(e0), b = C(e1); c.moveTo(a[0] - mj[0] * r0 * R, a[1] - mj[1] * r0 * R); c.lineTo(a[0] + mj[0] * r0 * R, a[1] + mj[1] * r0 * R); c.lineTo(b[0] + mj[0] * r1 * R, b[1] + mj[1] * r1 * R); c.lineTo(b[0] - mj[0] * r1 * R, b[1] - mj[1] * r1 * R); c.closePath(); };
  const e1 = o.e0 + o.h, crown = () => { c.beginPath(); ell(o.e0, o.r0); quad(o.e0, o.r0, e1, o.r1); if (o.dome) ell(e1, o.r1, Math.max(k, o.dome)); else ell(e1, o.r1); };
  const lw = Hd.wOut * 2.2, sd = Math.sign(l2[0] * mj[0] + l2[1] * mj[1]) || 1, lg = () => { const [x, y] = C(o.e0 + o.h * .5), g = c.createLinearGradient(x - mj[0] * sd * o.r0 * R, y - mj[1] * sd * o.r0 * R, x + mj[0] * sd * o.r0 * R, y + mj[1] * sd * o.r0 * R); g.addColorStop(0, o.colD); g.addColorStop(.5, o.col); g.addColorStop(.84, o.colL); g.addColorStop(1, o.col); return g; };
  if (o.brim) { c.beginPath(); ell(o.e0, o.brim); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = top ? (o.brimCol || o.col) : o.colD; c.fill(); if (o.brimLine) { c.beginPath(); ell(o.e0, o.brim * .86); c.lineWidth = Hd.wOut * .5; c.strokeStyle = o.brimLine; c.stroke(); } }
  crown(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); crown(); c.fillStyle = lg(); c.fill();
  c.save(); crown(); c.clip();
  o.pattern?.(c, { C, mj, R, ang, k, e1 });
  if (o.band) { const bh = o.bandH || .2, rb = lerp(o.r0, o.r1, bh / o.h) * 1.02; c.beginPath(); ell(o.e0 + .015, o.r0 * 1.02); quad(o.e0 + .015, o.r0 * 1.02, o.e0 + bh, rb); c.fillStyle = o.band; c.fill(); if (o.band2) { c.beginPath(); quad(o.e0 + bh * .38, o.r0 * 1.03, o.e0 + bh * .62, rb * 1.03); c.fillStyle = o.band2; c.fill(); } }
  if (top && !o.dome) { c.beginPath(); ell(e1, o.r1); c.fillStyle = o.colL; c.globalAlpha = .6; c.fill(); c.globalAlpha = 1; c.lineWidth = Hd.wOut * .7; c.strokeStyle = OUT; c.stroke(); }
  const [hx, hy] = C(o.e0 + o.h * (o.dome ? .7 : .58)); c.beginPath(); c.ellipse(hx + mj[0] * sd * o.r0 * R * .52, hy + mj[1] * sd * o.r0 * R * .52, R * .05, R * Math.min(.34, o.h * .28), ang, 0, TAU); c.fillStyle = 'rgba(255,255,255,.22)'; c.fill();
  c.restore();
  o.deco?.(c, { C, mj, R, ang, k, e1, Hd });
}


// ── motions (pure functions): return part of the state S ──
// arm swing in the body plane: upper arm at angle th from vertical (forward +), elbow bent by eb (rad, 0 = straight arm); J = solve(G, S) of the body. Returns the wrist target and the elbow pole.
export function swingArm(G, J, k, th, eb, o = {}) {
  const sg = k === 'L' ? 1 : -1, { N, Tup, Fc, Lc } = J, sh = N.clone().addScaledVector(Tup, -G.shDrop).addScaledVector(Lc, sg * G.shW);
  const dU = Tup.clone().multiplyScalar(-Math.cos(th)).addScaledVector(Fc, Math.sin(th)).addScaledVector(Lc, sg * (o.out ?? .12)).normalize();
  const pp = Fc.clone().multiplyScalar(Math.cos(th)).addScaledVector(Tup, Math.sin(th)), dF = dU.clone().multiplyScalar(Math.cos(eb)).addScaledVector(pp, Math.sin(eb)).addScaledVector(Lc, -sg * (o.in ?? .14) * Math.sin(eb)).normalize();
  const el = sh.clone().addScaledVector(dU, G.ua), wr = el.clone().addScaledVector(dF, G.fa);
  return { p: wr, pole: el.clone().sub(sh.clone().lerp(wr, .5)), kind: o.kind || 'fist' };
}
// walk along the path path(s) → [x, y, z] (ground point; s = distance travelled in m). The foot stays planted during stance (heel → flat → toe); the arms swing with bent elbows.
export function walk(G, path, s, o = {}) {
  const st = o.stride || .8, STANCE = .62, u = s / st, at = q => A3(path(q)), tan = q => { const d = at(q + .05).sub(at(q - .05)); d.y = 0; return d.normalize(); };
  const F = tan(s), yaw = Math.atan2(F.z, F.x), feet = {}, amp = o.amp ?? 1;
  for (const [k, off, sg] of [['L', 0, 1], ['R', .5, -1]]) { const ph = u + off, n = Math.floor(ph), fr = ph - n, sp = q => (q - off + STANCE / 2) * st + .03, lat = q => { const Fq = tan(q), Lq = v3().crossVectors(Y, Fq); return at(q).addScaledVector(Lq, sg * (G.hipW + .025)); };
    if (fr < STANCE) { const Fq = tan(sp(n)); feet[k] = { p: lat(sp(n)), yaw: Math.atan2(Fq.z, Fq.x) - sg * .12, pitch: lerp(-.25, 0, sst(0, .1, fr)) + sst(STANCE - .2, STANCE, fr) * .5 }; }
    else { const w = (fr - STANCE) / (1 - STANCE), we = w * w * (3 - 2 * w), a = lat(sp(n)), b = lat(sp(n + 1)), p = a.lerp(b, we), Fq = tan(lerp(sp(n), sp(n + 1), we)); feet[k] = { p, yaw: Math.atan2(Fq.z, Fq.x) - sg * .12, lift: Math.sin(Math.PI * w) * .12 * amp, pitch: lerp(.5, -.25, w) }; } }
  const S = { pos: at(s), yaw, crouch: o.crouch ?? .975, bob: -.028 * Math.cos(TAU * 2 * u) * amp - .012, lean: o.lean ?? .09, roll: .035 * Math.sin(TAU * u) * amp, twist: .16 * Math.cos(TAU * u) * amp, feet };
  const J = solve(G, S), c = Math.cos(TAU * u) * amp, arm = (k, q) => swingArm(G, J, k, .06 + .44 * q, .32 + .42 * Math.max(0, q) + .08 * (1 - Math.abs(q)), { kind: o.kind || 'fist' });
  S.hands = { L: arm('L', -c), R: arm('R', c) }; if (o.carry) S.hands[o.carry] = o.carryHand || { a: [.3, .1, -.55], kind: 'fist' };
  return S;
}
// calm standing: breathing, weight shift (the feet stay planted)
export function stand(G, pos, yaw, t, o = {}) {
  const P = A3(pos), F = v3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = v3().crossVectors(Y, F), sd = o.seed || 1, w = Math.sin(t * .8 + sd) * .02, feet = {};
  for (const [k, sg] of [['L', 1], ['R', -1]]) feet[k] = { p: P.clone().addScaledVector(Lv, sg * (G.hipW + .05)).addScaledVector(F, sg * (o.stagger ?? .03)) };
  return { pos: P, yaw, crouch: o.crouch ?? .972, hipOff: [0, w], bob: Math.sin(t * 1.9 + sd) * .006, roll: -w * .9, lean: .02, feet, head: { tilt: Math.sin(t * .6 + sd * 2) * .03, yaw: 0, pitch: 0 } };
}
// kneel on one knee (k 0 = standing → 1 = kneeling); side = which knee goes down
export function kneel(G, pos, yaw, k = 1, side = 'R') {
  const P = A3(pos), F = v3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = v3().crossVectors(Y, F), sg = side === 'L' ? 1 : -1, o = side === 'L' ? 'R' : 'L', e = k * k * (3 - 2 * k);
  return { pos: P, yaw, hipY: lerp(standY(G), .4, e), hipOff: [lerp(0, .05, e), 0], lean: .3 * e, feet: {
    [side]: { p: P.clone().addScaledVector(Lv, sg * .1).addScaledVector(F, -.42 * e), pitch: .9 * e, pole: F.clone().multiplyScalar(.6).addScaledVector(Y, lerp(.1, -1, e)) },
    [o]: { p: P.clone().addScaledVector(Lv, -sg * .12).addScaledVector(F, .26 * e) } } };
}
// sit (seat height seatY above pos)
export function sit(G, pos, yaw, seatY = .45) {
  const P = A3(pos), F = v3(Math.cos(yaw), 0, Math.sin(yaw)), Lv = v3().crossVectors(Y, F), feet = {};
  for (const [k, sg] of [['L', 1], ['R', -1]]) feet[k] = { p: P.clone().addScaledVector(Lv, sg * .11).addScaledVector(F, .36), pole: F.clone().addScaledVector(Y, .8) };
  return { pos: P, yaw, hipY: seatY + .1, lean: -.06, feet, hands: { L: { a: [.5, .06, -.5] }, R: { a: [.5, .06, -.5] } } };
}
export const mixS = (A, B, u) => { // simple blend of two states (numbers and points are interpolated linearly)
  const m = (a, b) => typeof a === 'number' && typeof b === 'number' ? lerp(a, b, u) : a && b && a.isVector3 && b.isVector3 ? a.clone().lerp(b, u) : Array.isArray(a) && Array.isArray(b) ? a.map((x, i) => lerp(x, b[i], u)) : a && b && typeof a === 'object' && typeof b === 'object' ? Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, m(a[k] ?? b[k], b[k] ?? a[k])])) : u < .5 ? a : b;
  return m(A, B);
};

// ── 2D helpers: convex hull of projected 3D points, smooth path, colour shading by the sun ──
const hull2 = P => { const p = P.map(q => [q.x, q.y]).sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  up.pop(); lo.pop(); return lo.concat(up); };
const pathSmooth = (c, H) => { const n = H.length; c.beginPath(); if (n < 3) { H.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); return; }
  const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = m(H[n - 1], H[0]); c.moveTo(s[0], s[1]);
  for (let i = 0; i < n; i++) { const q = m(H[i], H[(i + 1) % n]); c.quadraticCurveTo(H[i][0], H[i][1], q[0], q[1]); } c.closePath(); };
const rgbOf = h => { if (typeof h !== 'string') return [128, 128, 128]; if (h[0] === '#') { const x = h.length === 4 ? h.slice(1).split('').map(q => q + q).join('') : h.slice(1, 7), n = parseInt(x, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  const m = h.match(/[\d.]+/g); return m && m.length >= 3 ? m.slice(0, 3).map(Number) : [128, 128, 128]; };
export const mixC = (a, b, u) => { const A = rgbOf(a), B = rgbOf(b); return `rgb(${A.map((x, i) => Math.round(lerp(x, B[i], u))).join(',')})`; };
// linear gradient across the hull H: the side away from the sun is cool and darker, the side towards the sun warm and lighter (scene light on the card, same as the body)
const shadeFill = (c, H, l3, col, k = 1) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const q of H) { x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.max(x1 - x0, y1 - y0) * .55 + 1e-6, ll = Math.hypot(l3[0], l3[1]) || 1, lx = l3[0] / ll, ly = l3[1] / ll;
  const g = c.createLinearGradient(cx - lx * R, cy - ly * R, cx + lx * R, cy + ly * R); g.addColorStop(0, mixC(col, '#2a2146', .34 * k)); g.addColorStop(.55, col); g.addColorStop(1, mixC(col, '#fff3dc', .3 * k)); return g; };
// palm / boot part: hull of points (hull) or capsule (finger, thumb); draws outline, fill and depth
function part(D, pts, col, z, ow, o = {}) {
  const { c, cz, zc, l3 } = D, H = hull2(pts); if (H.length < 3) return H;
  pathSmooth(cz, H); cz.fillStyle = zc(o.zd ?? z); cz.fill();
  pathSmooth(c, H); c.lineJoin = 'round'; if (ow > 0) { c.lineWidth = ow * 2; c.strokeStyle = OUT; c.stroke(); } c.fillStyle = o.flat ? col : shadeFill(c, H, l3, col, o.k ?? 1); c.fill(); return H;
}
function capsule(D, A, B, r, col, ow, zd) {   // A, B projected points, r radius in world units (multiplied by the scale)
  const { c, cz, zc } = D, w = 2 * r * (A.s + B.s) / 2; cz.beginPath(); cz.moveTo(A.x, A.y); cz.lineTo(B.x, B.y); cz.lineCap = 'round'; cz.lineWidth = w * 1.2; cz.strokeStyle = zc(zd ?? (A.z + B.z) / 2); cz.stroke();
  c.lineCap = 'round'; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.lineWidth = w + ow * 2; c.strokeStyle = OUT; c.stroke(); c.lineWidth = w; c.strokeStyle = col; c.stroke();
}

// ── palms: mitten (def.mitten) / leather glove (def.glove) / simple dot ──
// palm frame from solve: wrist ha, axis hd (towards the fingers), palm normal hn, thumb ht. Bodies: palm (hull of rings), thumb and fingers (capsules), cuff (truncated cone).
function drawHand(D, k) {
  const { c, G, J, pr, def, f } = D, kind = J['hk' + k];
  if (kind === 'pocket' || kind === 'hide') return;
  if (!def.mitten && !def.glove) return dotHand(D, k);
  const M = def.mitten, Gl = def.glove, sp = J['hs' + k], W0 = J['hw' + k] || J['ha' + k], hx = J['hd' + k], pn = J['hn' + k], tb = J['ht' + k], toCam = f.clone().negate();
  const L = G.handL, a = G.handW / 2, b = a * (M ? .66 : .52), P3 = (x, y, z) => W0.clone().addScaledVector(tb, x).addScaledVector(hx, y).addScaledVector(pn, z), P2 = (x, y, z) => pr(P3(x, y, z));
  const s0 = pr(W0).s, ow = G.wOut * .62 * s0, col = (M || Gl).col, colC = (M || Gl).cuff || col, pal = pr(J['pa' + k]);
  let zH = pal.z; const bar = J['hb' + k]; if (kind === 'grip' && bar) zH = Math.min(zH, pr(onSeg(bar.a, bar.b, J['pa' + k])).z - .035);
  const ring = (y, ra, rb, out, cx = 0, cz0 = 0, n = 14) => { for (let i = 0; i < n; i++) { const q = i / n * TAU; out.push(P2(cx + ra * Math.cos(q), y, cz0 + rb * Math.sin(q))); } return out; };
  const fistK = kind === 'fist' || kind === 'grip' || kind === 'point' || kind === 'two', parts = [];
  // palm
  const body = [];
  if (M && !fistK) { for (const [y, ra, rb] of [[0, .86, .9], [.2, .96, 1], [.45, 1, 1], [.6, .98, .96]]) ring(y * L, ra * a, rb * b, body);
    for (const th of [.5, .95, 1.3]) ring((.6 + .4 * Math.sin(th)) * L, .98 * a * Math.cos(th), .96 * b * Math.cos(th), body, 0, 0, 10); body.push(P2(0, L, 0)); }
  else if (fistK) { const K = M ? 1.1 : 1; for (const [y, ra, rb] of [[0, .9, .95], [.22, 1.04, 1.14], [.45, 1.06, 1.2]]) ring(y * L, ra * a * K, rb * b * K, body);
    for (const th of [.55, 1.0, 1.35]) ring((.45 + .36 * Math.sin(th)) * L, 1.06 * a * K * Math.cos(th), 1.2 * b * K * Math.cos(th), body, 0, .3 * b * Math.sin(th), 10); body.push(P2(0, .82 * L, .35 * b)); }
  else { for (const [y, ra, rb] of [[0, .86, 1], [.25, .95, 1], [.5, 1, .9]]) ring(y * L, ra * a, rb * b, body); for (const th of [.6, 1.2]) ring((.5 + .1 * Math.sin(th)) * L, a * Math.cos(th), .9 * b * Math.cos(th), body, 0, 0, 10); }
  parts.push({ t: 'h', pts: body, col, z: pal.z, fist: fistK });
  // thumb
  const thumb = (base, tip, r) => parts.push({ t: 'c', A: P2(...base), B: P2(...tip), r, col, z: (pr(P3(...base)).z + pr(P3(...tip)).z) / 2 });
  const add = (p, d, l) => [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l], nd = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
  if (fistK) thumb([.8 * a, .28 * L, .45 * b], [.18 * a, .5 * L, 1.25 * b], (M ? .32 : .25) * a);
  else { const wv = kind === 'wave' ? 1 : 0, base = [.74 * a, .24 * L, .22 * b]; thumb(base, add(base, nd(.74 + .2 * wv, .64 - .2 * wv, .2), (M ? .4 : .36) * L), (M ? .34 : .25) * a); }
  // fingers: always for a glove, for a mitten only with point / two (knitted fingers)
  const fx = [.64, .21, -.22, -.64], fl = [.4, .45, .42, .33], fr = (M ? .26 : .21) * a, ext = kind === 'point' ? [1, 0, 0, 0] : kind === 'two' ? [1, 1, 0, 0] : fistK ? [0, 0, 0, 0] : [1, 1, 1, 1];
  const spr = sp ?? (kind === 'two' ? .32 : kind === 'wave' ? .55 : .25);
  for (let i = 0; i < 4; i++) { const xb = fx[i] * a * (M ? .8 : 1);
    if (ext[i]) { if (M && !fistK) continue; const base = [xb, (fistK ? .5 : .52) * L, .05 * b]; let dx = 0;
      if (kind === 'two') dx = (i === 0 ? .5 : -.5) * spr; else if (!fistK) dx = (fx[i] / .64) * spr * .5;
      parts.push({ t: 'c', A: P2(...base), B: P2(...add(base, nd(dx, 1, 0), fl[i] * L * (M ? .95 : 1))), r: fr, col, z: pr(P3(...base)).z - .002 }); }
    else if (Gl && !(M && fistK)) parts.push({ t: 'c', A: P2(xb, .5 * L, .25 * b), B: P2(xb * .95, .6 * L, .95 * b), r: fr * 1.1, col, z: pr(P3(xb, .55 * L, .6 * b)).z }); }
  // cuff: mitten = ribbed band, glove = flared leather cuff
  const cuff = [], fl2 = Gl ? (Gl.flare == null ? 1.55 : Gl.flare < 1 ? 1 + Gl.flare : Gl.flare) : 1, y0 = -G.cuffL, y1 = (M ? .1 : .06) * L;
  ring(y1, (M ? .97 : .9) * a, (M ? 1.08 : 1.2) * b, cuff); ring(y0, (M ? .99 : 1.05 * fl2) * a, (M ? 1.1 : 1.5 * fl2) * b, cuff);
  parts.push({ t: 'h', pts: cuff, col: colC, z: pr(P3(0, (y0 + y1) / 2, 0)).z, cuff: true });
  // draw from the farthest part
  parts.sort((p, q) => q.z - p.z);
  for (const p of parts) {
    if (p.t === 'c') { capsule(D, p.A, p.B, p.r, p.col, ow, zH); continue; }
    const H = part(D, p.pts, p.col, p.z, ow, { zd: zH });
    if (p.cuff && H.length > 2) { c.save(); pathSmooth(c, H); c.clip(); c.lineCap = 'round';
      if (M) { const dk = mixC(colC, '#1d1722', .3); for (let i = 0; i < 16; i++) { const q = i / 16 * TAU, nrm = tb.clone().multiplyScalar(Math.cos(q)).addScaledVector(pn, Math.sin(q)); if (nrm.dot(toCam) < .12) continue;
          const A = P2(.98 * a * Math.cos(q), y0 + .004, 1.09 * b * Math.sin(q)), B = P2(.97 * a * Math.cos(q), y1 - .004, 1.08 * b * Math.sin(q)); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.lineWidth = .0045 * s0; c.strokeStyle = dk; c.stroke(); } }
      else { const lt = mixC(colC, '#fff3dc', .45); c.setLineDash([.008 * s0, .006 * s0]); c.beginPath(); let pen = false; for (let i = 0; i <= 24; i++) { const q = i / 24 * TAU, nrm = tb.clone().multiplyScalar(Math.cos(q)).addScaledVector(pn, Math.sin(q));
          if (nrm.dot(toCam) < .05) { pen = false; continue; } const A = P2(1.0 * fl2 * a * Math.cos(q) * .93, y0 * .78, 1.42 * fl2 * b * Math.sin(q) * .93); pen ? c.lineTo(A.x, A.y) : c.moveTo(A.x, A.y); pen = true; } c.lineWidth = .0035 * s0; c.strokeStyle = lt; c.stroke(); c.setLineDash([]); }
      c.restore(); }
    if (p.fist && H.length > 2) {   // fingers curl across the palm (with a bar grip the bar emerges from under this line)
      c.save(); pathSmooth(c, H); c.clip(); c.beginPath(); let pen = false; for (let i = 0; i <= 16; i++) { const q = -1.2 + 2.4 * i / 16, nrm = tb.clone().multiplyScalar(Math.sin(q)).addScaledVector(pn, Math.cos(q)); if (nrm.dot(toCam) < .05) { pen = false; continue; }
        const P = P2(1.05 * a * Math.sin(q) * (M ? 1.1 : 1), .6 * L, 1.2 * b * Math.cos(q) * (M ? 1.1 : 1)); pen ? c.lineTo(P.x, P.y) : c.moveTo(P.x, P.y); pen = true; } c.lineWidth = ow * .9; c.strokeStyle = mixC(col, '#1d1722', .55); c.stroke(); c.restore(); }
    if (p.t === 'h' && !p.cuff && M && D.ppm * L * s0 > 26) {   // knitting: "v" rows on the side facing the camera
      c.save(); pathSmooth(c, H); c.clip(); c.strokeStyle = M.knit || mixC(col, '#1d1722', .35); c.globalAlpha = .55; c.lineWidth = .0028 * s0; c.lineCap = 'round';
      const yTop = (fistK ? .62 : .9) * L, rr = fistK ? 1.06 : 1;
      for (let y = .06 * L; y < yTop; y += .022) for (let q = -Math.PI; q < Math.PI; q += .42) { const nrm = tb.clone().multiplyScalar(Math.cos(q)).addScaledVector(pn, Math.sin(q)); if (nrm.dot(toCam) < .3) continue;
        const Q = P2(rr * a * Math.cos(q), y, rr * b * Math.sin(q)), U = P2(rr * a * Math.cos(q), y + .008, rr * b * Math.sin(q)), ux = U.x - Q.x, uy = U.y - Q.y, ul = Math.hypot(ux, uy) || 1e-6, w = .0055 * s0, px = -uy / ul * w, py = ux / ul * w;
        c.beginPath(); c.moveTo(U.x + px, U.y + py); c.lineTo(Q.x, Q.y); c.lineTo(U.x - px, U.y - py); c.stroke(); }
      c.restore(); }
  }
}
function dotHand(D, k) {   // simple palm: a dot (point = a short dash)
  const { c, cz, zc, G, J, Q, def } = D, h = Q['ha' + k], el = Q['el' + k], dx = h.x - el.x, dy = h.y - el.y, dl = Math.hypot(dx, dy) || 1e-6, kind = J['hk' + k], rr = G.hand * h.s * (kind === 'open' ? 1.2 : 1), hx = h.x + dx / dl * rr * .35, hy = h.y + dy / dl * rr * .35, HC = def.hand;
  cz.beginPath(); cz.arc(hx, hy, rr * 3, 0, TAU); cz.fillStyle = zc(h.z); cz.fill();
  if (kind === 'point') { c.beginPath(); c.moveTo(hx, hy); c.lineTo(hx + dx / dl * rr * 2.6, hy + dy / dl * rr * 2.6); c.lineWidth = G.wLimb * .85 * h.s; c.strokeStyle = HC ? OUT : (def.armCol || OUT); c.stroke(); }
  c.beginPath(); c.arc(hx, hy, rr * (HC ? 1.15 : 1), 0, TAU); c.fillStyle = HC ? HC[0] : (def.armCol || OUT); c.fill(); if (HC) { c.lineWidth = G.wOut * .7 * h.s; c.strokeStyle = OUT; c.stroke(); }
}

// ── boot (def.boot { col, sole, lace }): shaft (truncated cylinder), instep with toe (egg), sole with heel; rotated by pitch around the ankle ──
function drawBoot(D, k) {
  const { c, G, J, pr, def, f } = D, B = def.boot, K = G.bootK || 1, an = J['an' + k], fd0 = J['fd' + k], p = J['fp' + k], ah = G.ankle / K, toCam = f.clone().negate();
  const fd = fd0.clone().multiplyScalar(Math.cos(p)).addScaledVector(Y, -Math.sin(p)), fu = fd0.clone().multiplyScalar(Math.sin(p)).addScaledVector(Y, Math.cos(p)), lat = v3().crossVectors(Y, fd0).normalize();
  const P3 = (x, y, z) => an.clone().addScaledVector(fd, x * K).addScaledVector(fu, y * K).addScaledVector(lat, z * K), P2 = (x, y, z) => pr(P3(x, y, z));
  const A = pr(an), s0 = A.s, ow = G.wOut * .62 * s0, shaft = [], foot = [], sole = [];
  for (const [y, cx, rx, rz] of [[-.012, -.004, .043, .036], [.04, -.002, .041, .035], [.088, 0, .039, .034]]) for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; shaft.push(P2(cx + rx * Math.cos(q), y, rz * Math.sin(q))); }
  for (const [x, cy, ry, rz] of [[-.046, -ah + .036, .033, .031], [-.01, -ah + .045, .043, .037], [.045, -ah + .036, .034, .042], [.095, -ah + .028, .027, .039], [.128, -ah + .022, .019, .028]])
    for (let i = 0; i < 14; i++) { const q = i / 14 * TAU; foot.push(P2(x, cy + ry * Math.sin(q), rz * Math.cos(q))); }
  foot.push(P2(.145, -ah + .02, 0));
  for (const [x, rz] of [[-.052, .032], [-.02, .035], [.02, .038], [.06, .045], [.1, .041], [.132, .03], [.149, .012]]) for (const y of [-ah, -ah + .017]) for (const z of [-rz, rz]) sole.push(P2(x, y, z));
  for (const x of [-.052, -.006]) for (const y of [-ah, -ah + .03]) for (const z of [-.031, .031]) sole.push(P2(x, y, z));
  const below = fu.dot(toCam) < -.05;   // the camera sees the sole from below → sole on top, otherwise under the upper
  const drawSole = () => part(D, sole, B.sole || '#3a2a20', A.z, ow, { k: .5 });
  if (!below) drawSole();
  // upper: outlines of both bodies first, then the fills (shared outline)
  const Hs = hull2(shaft), Hf = hull2(foot), all = Hs.concat(Hf), { c: cc, cz, zc, l3 } = D;
  for (const H of [Hs, Hf]) { pathSmooth(cz, H); cz.fillStyle = zc(A.z); cz.fill(); pathSmooth(cc, H); cc.lineJoin = 'round'; cc.lineWidth = ow * 2; cc.strokeStyle = OUT; cc.stroke(); }
  const g = shadeFill(cc, all, l3, B.col); for (const H of [Hs, Hf]) { pathSmooth(cc, H); cc.fillStyle = g; cc.fill(); }
  // top rim of the shaft and laces on the instep (if the front faces the camera)
  const ft = fd0.dot(toCam), up = fu.dot(toCam);
  if (up > .05) { cc.beginPath(); for (let i = 0; i <= 20; i++) { const q = i / 20 * TAU, P = P2(.039 * Math.cos(q), .088, .034 * Math.sin(q)); i ? cc.lineTo(P.x, P.y) : cc.moveTo(P.x, P.y); } cc.closePath(); cc.fillStyle = mixC(B.col, '#1d1722', .45); cc.fill(); cc.lineWidth = ow * .8; cc.strokeStyle = OUT; cc.stroke(); }
  if (ft > .12 && B.lace) { cc.strokeStyle = B.lace; cc.lineWidth = .0055 * s0; cc.lineCap = 'round'; const L = [[.036, .075], [.038, .05], [.043, .026], [.058, .006], [.078, -.008]];
    for (let i = 0; i < L.length - 1; i++) for (const sg of [-1, 1]) { const P = P2(L[i][0], L[i][1], sg * .016), Q = P2(L[i + 1][0], L[i + 1][1], -sg * .016); cc.beginPath(); cc.moveTo(P.x, P.y); cc.lineTo(Q.x, Q.y); cc.stroke(); } }
  { const P = P2(.07, -ah + .066, 0), Q = P2(.12, -ah + .046, 0); cc.beginPath(); cc.moveTo(P.x, P.y); cc.lineTo(Q.x, Q.y); cc.lineWidth = .006 * s0; cc.lineCap = 'round'; cc.strokeStyle = 'rgba(255,240,215,.35)'; cc.stroke(); }
  if (below) drawSole();
}
