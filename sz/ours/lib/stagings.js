// lib/stagings.js (Cons & Coins, on the Segment Zero engine): THE STAGINGS of the look library: who stands where, who moves, and what the hands do. The sixth part of a LOOK PLAN
// (look/plan.json "staging", chosen by pipeline/look.py from sz/ours/look_library.json: not one of the last three films' stagings when another one tells the story).
//   handover     two people, two crates, one thing by its handle (lib/handover.js, the look film's own action: not in this file)
//   climb        one person climbs a ladder up a wall of barrels; the top barrel is empty and rocks under the weight
//   alone        one person at a running machine; a hand goes into the pocket and comes out with something
//   file         one leader sends a file of people through a doorway; they march up the way in step and in
//   chain        three people in a row; one small thing on a string goes from hand to hand and into a pot
//   finds_first  an animal finds the thing on the ground first; its owner comes after
//   const S = await stage(ctx, W, P, sc)       W = lib/look.js place(), P = the plan, sc = the scene { cast, names, sign }
// Every staging answers the same questions, so every camera move, pacing and body language of the library works on it:
//   S.beats      its own eight times (s) for lib/look.js clock(): start, reach, lift, offer, pass, down, clear, end (the sentences fall on them)
//   S.centre, S.wide, S.follow(u) → { y, z }    where the camera looks, how much further it stands, and how it goes along with the action (metres, action time)
//   S.update(u, t)    poses and draws everything at action time u, film time t (pure: the renderer jumps in time)
//   S.subjects(u), S.contacts(u), S.focus(u), S.staging(inv)     for framecheck, the look probe, the focus and stagecheck's declared exceptions (inv: action time → film time)
// Sets here are stand-ins of simple parts (as the look film's crates), not library models: barrels, a radar set, a doorway, a teapot, a dog.
import * as THREE from 'three';
import { seg, ss } from '../core/cam.js';
import * as R6 from '../cast/figure.js';
import * as A from '../cast/acting.js';
import { CAST } from '../cast/costumes.js';
import MIL from '../cast/costumes_military.js';
import * as ST from './staging.js';
import { crateY, shoulderY, HIP } from './handover.js';

export const BEATS = [0, .6, 1.1, 2.6, 3.0, 4.5, 5.0, 6];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, lerp = (a, b, u) => a + (b - a) * u, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .8, ...o }), metal = (c, r = .4) => mat(c, { metalness: .55, roughness: r });
const add = (g, name, geo, m, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(geo, m); q.name = name; q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (r0, r1, h, n = 28) => new THREE.CylinderGeometry(r0, r1, h, n);
const group = name => { const g = new THREE.Group(); g.name = name; return g; };
const yawTo = (p, q) => Math.atan2(q.z - p.z, q.x - p.x);
const turn = (y0, y1, u) => y0 + ((((y1 - y0 + Math.PI) % TAU) + TAU) % TAU - Math.PI) * u;
const mix = (a, b, u) => u <= 0 ? a : u >= 1 ? b : { mix: [a, b, u] };
// a small painted sign: lines of text on a colour
function sign(lines, w, h, { bg = '#efe3c4', ink = '#2a2320', px = 512, size = .3 } = {}) {
  const c = document.createElement('canvas'); c.width = px; c.height = Math.round(px * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = ink; g.lineWidth = px * .015; g.strokeRect(px * .025, px * .025, c.width - px * .05, c.height - px * .05);
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((s, i) => { let f = c.height * size; g.font = `700 ${f}px Georgia, serif`; const m = g.measureText(s).width; if (m > c.width * .88) { f *= c.width * .88 / m; g.font = `700 ${f}px Georgia, serif`; }
    g.fillText(s, c.width / 2, c.height * (i + .5) / lines.length * .86 + c.height * .07); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ map: t, roughness: .75 });
}
// a uniform of the time on a face of the cast: dark blue tunic, red collar, brass buttons, the spiked helmet (Prussian infantry, about 1906); the cast files stay as they are
const DRESS = { prussian: d => ({ ...d, hairTop: undefined, hair: MIL.soldier_tache.hair, hairCol: MIL.soldier_tache.hairCol, brow: MIL.soldier_tache.brow,
  hat: { e0: .56, h: .46, r0: 1.0, r1: .74, dome: .85, k: .2, tilt: .02, col: '#1b1b22', colD: '#08080c', colL: '#4a4a58', band: '#c9a24a', bandH: .07, deco(c, { C, R, ang, e1, Hd }) {
    const brass = '#d8b04e', put = (x, y, f) => { c.save(); c.translate(x, y); c.rotate(ang + Math.PI); f(); c.restore(); }, line = w => { c.lineWidth = Hd.wOut * w; c.strokeStyle = '#1d1722'; c.lineJoin = 'round'; c.stroke(); };
    const [tx, ty] = C(e1 + .6), [px, py] = C(.86); put(tx, ty, () => { c.beginPath(); c.moveTo(-R * .2, R * .02); c.lineTo(-R * .06, -R * .14); c.lineTo(0, -R * .62); c.lineTo(R * .06, -R * .14); c.lineTo(R * .2, R * .02); c.closePath(); c.fillStyle = brass; c.fill(); line(1.1); });
    if ((Hd.vis ?? 1) > .05 && Math.abs(Hd.fx || 0) < .95) put(px + (Hd.fx || 0) * R * .5, py, () => { c.beginPath(); c.moveTo(0, R * .2); for (const [x, y] of [[-.12, .02], [-.34, .1], [-.3, -.14], [-.1, -.1], [0, -.24], [.1, -.1], [.3, -.14], [.34, .1], [.12, .02]]) c.lineTo(x * R, y * R); c.closePath(); c.fillStyle = brass; c.fill(); line(.7); }); } },
  costume(B) { B.band(0, 1, '#27385e'); B.band(.9, 1, '#b3262c'); B.band(.3, .38, '#17171b'); B.vline(0, .02, .3, .012, 'rgba(0,0,0,.35)'); B.vline(.1, .38, .9, .012, '#b3262c');
    for (const v of [.82, .72, .62, .52, .44]) B.spot(0, v, c => { c.beginPath(); c.arc(0, 0, .017, 0, TAU); c.fillStyle = '#d8b04e'; c.fill(); c.lineWidth = .005; c.strokeStyle = '#4a3410'; c.stroke(); });
    B.vline(.75, .3, .97, .04, '#1d1722'); B.vline(.75, .3, .97, .026, '#8a5a30');      // the sling over the left shoulder (angles in radians, 0 = the chest), the rifle behind it
    for (const [v0, v1, w, c] of [[.42, .97, .05, '#1d1722'], [.1, .5, .105, '#1d1722'], [.44, .95, .026, '#8b929c'], [.12, .48, .08, '#9a6234'], [.48, .72, .04, '#9a6234']]) B.vline(2.4, v0, v1, w, c);
    B.spot(0, .34, c => { c.fillStyle = '#d8b04e'; c.fillRect(-.035, -.026, .07, .052); c.lineWidth = .006; c.strokeStyle = '#1d1722'; c.strokeRect(-.035, -.026, .07, .052); }); },
  boot: { col: '#17171b', sole: '#050507', lace: null } }),
  courier: d => ({ ...d, hand: ['#f4efe2'], glove: { ...d.glove, col: '#f4efe2', cuff: '#c9a24a' }, costume(B) {      // a messenger: brown jacket, brass buttons, a leather satchel on a strap across the chest
    B.band(0, 1, '#8a5a34'); B.band(.93, 1, '#e8dcc0'); B.band(0, .05, '#6a4124'); B.vline(0, .05, .93, .01, 'rgba(40,20,8,.55)'); for (const v of [.8, .66, .52, .38]) B.spot(.03, v, c => { c.beginPath(); c.arc(0, 0, .015, 0, TAU); c.fillStyle = '#e0b04a'; c.fill(); c.lineWidth = .004; c.strokeStyle = '#4a3410'; c.stroke(); });
    B.spot(0, .58, c => { c.rotate(-.62); c.fillStyle = '#4b2a14'; c.fillRect(-.024, -.3, .048, .6); }); B.spot(-.13, .24, c => { c.fillStyle = '#5b3318'; c.strokeStyle = '#1d1722'; c.lineWidth = .009; c.fillRect(-.1, -.075, .2, .15); c.strokeRect(-.1, -.075, .2, .15); c.fillStyle = '#7a4826'; c.fillRect(-.1, -.075, .2, .07); c.fillStyle = '#e0b04a'; c.fillRect(-.014, -.02, .028, .03); }); } }),
  clerk: d => ({ ...d, costume(B) { d.costume(B);      // he counts: a clipboard with tally marks hangs on his coat
    B.spot(-.7, .36, c => { c.rotate(-.1); c.strokeStyle = '#1d1722'; c.lineWidth = .009; c.fillStyle = '#a8703a'; c.fillRect(-.085, -.12, .17, .24); c.strokeRect(-.085, -.12, .17, .24); c.fillStyle = '#fbf7ea'; c.fillRect(-.068, -.1, .136, .19); c.fillStyle = '#c9ccd0'; c.fillRect(-.035, .08, .07, .04); c.strokeRect(-.035, .08, .07, .04);
      c.lineWidth = .0075; c.lineCap = 'round'; for (const [x, y] of [[-.052, .02], [.012, .02], [-.052, -.065]]) { for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(x + i * .011, y); c.lineTo(x + i * .011, y + .045); c.stroke(); } c.beginPath(); c.moveTo(x - .006, y + .008); c.lineTo(x + .04, y + .038); c.stroke(); } }); } }),
  merchant: d => ({ ...d, hat: { ...d.hat, col: '#34323d', colD: '#1f1d26', colL: '#5b5868', band: '#8a2233', deco(c, A) {      // a black felt top hat with a wine-red band and a real top face: the grey one with the gold band looked like a glass of tea from above
    d.hat.deco?.(c, A); const { C, mj, R, ang, k, e1, Hd } = A, r = d.hat.r1; if (Hd.el < 0) return; const [x, y] = C(e1); c.beginPath(); c.ellipse(x, y, r * R * .97, r * R * k * .95, ang, 0, TAU); c.fillStyle = '#4b4957'; c.fill(); c.lineWidth = R * .045; c.strokeStyle = '#15131a'; c.stroke(); } } }),
  buyer: d => ({ ...d, hand: ['#f4efe2'], glove: { ...d.glove, col: '#f4efe2', cuff: '#e8b84a' } }),      // pale gloves: dark ones were lost on the desk behind her
  boots: d => ({ ...d, legCol: '#1c2a4c', boot: { col: '#17171b', sole: '#050507', lace: null }, hat: { ...d.hat, col: '#2c3d6b', colD: '#1a2546', colL: '#5a70a8', band: '#b3262c' },      // an army officer: blue cap with a red band, red collar, shoulder boards, a belt; trousers and closed boots
    costume(B) { d.costume(B); B.band(.92, 1, '#b3262c'); B.band(.32, .39, '#d9b45a'); for (const u of [-.17, .17]) B.spot(u, .9, c => { c.fillStyle = '#d8b04e'; c.strokeStyle = '#1d1722'; c.lineWidth = .008; c.fillRect(-.055, -.02, .11, .04); c.strokeRect(-.055, -.02, .11, .04); }); } }) };      // the face and coat as they are, with trousers and closed boots
// key = a face of the cast, or "key/dress"; name = who it is in this story (the figure's name in lines.json "shows")
let INDOOR = false;     // in a room the sun's shadow map lies grey over a whole face: there a figure casts a shadow but takes none
async function person(ctx, key0, name) {
  const [key, dress] = key0.split('/'), d0 = CAST[key] || (await import('../cast/costumes_civil.js')).default[key] || (await import('../cast/costumes_military.js')).default[key];
  if (!d0 || (dress && !DRESS[dress])) throw new Error(`stagings: no person ${key0}`);
  const d = dress ? DRESS[dress](d0) : d0, p = R6.make(ctx, name ? { ...d, name } : d, INDOOR ? { receive: false } : {}), m = p.mesh.material, K = 'nz = min(nz, -.05);', U = 'uniform float expo,', draw = p.draw;
  // a boot is drawn at the depth of its ankle: seen from above, its toe lay under the floor and only the outline was left. What lies below the ankles comes .2 m nearer
  if (!m.fragmentShader.includes(K) || !m.fragmentShader.includes(U)) throw new Error('stagings: the figure shader has changed');
  m.uniforms.ankY = { value: -1e3 }; m.fragmentShader = m.fragmentShader.replace(U, 'uniform float ankY, expo,').replace(K, 'nz += .2 * (1. - smoothstep(ankY, ankY + .06, cameraPosition.y + (vW.y - cameraPosition.y) * nz / vVz)); ' + K);
  p.draw = (S, o) => { const r = draw(S, o); m.uniforms.ankY.value = Math.min(p.J.anL.y, p.J.anR.y); return r; };
  return p;
}
const sub = (p, feet, key) => ({ name: p.def.name, head: p.J.Hc.toArray(), feet: feet.toArray ? feet.toArray() : [...feet], key, face: p.J.F.toArray() });
const expr = (keys, seed) => { const f = R6.exprTrack(keys.map(([t, e]) => [t, e, .25]), seed); return u => f(u).E; };
const talk = (S, e) => ({ ...S, E: { ...e, ...(S.E || {}) } });
const LAP = { chest: [.25, .05, -.14], kind: 'fist', palmB: [-1, 0, 0], poleB: [-.4, .9, -.5] };       // a hand at the coat's edge

// the plan's body language (motion.p) on a pose: how deep the knees, how the body leans and sways, how the head goes. The gestures and faces belong to the staging
function style(P, S, t, i = 0) {
  const M = P.motion?.p || {}, w = TAU * (M.rate ?? .4), ph = i * 1.7, sw = M.sway ?? 0, h = S.head || {};
  return { ...S, crouch: (S.crouch ?? .972) * (M.crouch ?? .972) / .972 * (1 - (M.bounce || 0) * (.5 - .5 * Math.cos(w * t + ph))), lean: (S.lean || 0) + (M.lean || 0) * .7 + .35 * sw * Math.sin(w * .5 * t + ph), roll: (S.roll || 0) + .5 * sw * Math.sin(w * .5 * t + ph * 2),
    head: { ...h, yaw: (h.yaw || 0) + (M.head || 0) * Math.sin(w * .7 * t + ph * 3), pitch: (h.pitch || 0) + (M.chin || 0) } };
}

// ═══ climb: a wall of barrels, a ladder, one person; the top barrel is empty and rocks ═══
const DRUM = { r: .28, h: .72 };
function grain(k) {      // weathered boards: long dark lines, a knot or two, nail heads at both ends
  const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'), rnd = i => { const q = Math.sin(i * 91.7 + k * 37.3) * 4375.5; return q - Math.floor(q); }; x.fillStyle = '#fff'; x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 26; i++) { const y = rnd(i) * 128, l = 200 + 700 * rnd(i + 40), x0 = rnd(i + 80) * 900 - 100; x.strokeStyle = `rgba(40,24,12,${.18 + .3 * rnd(i + 120)})`; x.lineWidth = 1 + 2.5 * rnd(i + 160); x.beginPath(); x.moveTo(x0, y); x.bezierCurveTo(x0 + l * .3, y + 8 * (rnd(i + 200) - .5), x0 + l * .7, y + 8 * (rnd(i + 240) - .5), x0 + l, y); x.stroke(); }
  for (let i = 0; i < 2; i++) { const px = 150 + 700 * rnd(i + 300), py = 30 + 70 * rnd(i + 310); for (const [r, a] of [[16, .2], [10, .35], [5, .6]]) { x.fillStyle = `rgba(40,24,12,${a})`; x.beginPath(); x.ellipse(px, py, r * 1.7, r, 0, 0, TAU); x.fill(); } }
  x.fillStyle = '#2a2420'; for (const px of [22, 1002]) for (const py of [34, 94]) { x.beginPath(); x.ellipse(px, py, 4, 7, 0, 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function drum(col, label) {
  const g = group('barrel'), m = mat(col, { metalness: .35, roughness: .5 }), d = mat('#2b3640', { metalness: .5, roughness: .45 }), { r, h } = DRUM;
  add(g, 'barrel', cyl(r, r, h, 32), m, 0, h / 2);
  for (const y of [.012, h / 3, h * 2 / 3, h - .012]) add(g, 'barrel', new THREE.TorusGeometry(r, .014, 8, 36).rotateX(Math.PI / 2), y > .1 && y < h - .1 ? m : d, 0, y);
  add(g, 'barrel', cyl(r - .02, r - .02, .008, 32), d, 0, h - .003); add(g, 'barrel', cyl(.035, .035, .014, 12), metal('#c9ccd0'), .13, h - .002, .19);
  if (label) add(g, 'barrel', new THREE.CylinderGeometry(r + .003, r + .003, h * .27, 20, 1, true, -.625, 1.25), label, 0, h * .5).rotation.y = -Math.PI / 2;
  return g;
}
function stencil(word) {      // white paint through a stencil: only the letters, each with its bridge
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d'); x.fillStyle = '#f4efe2'; x.font = '900 300px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, 512, 172, 980); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < word.length; i++) x.fillRect(1024 * (i + .5) / word.length - 7, 0, 14, 320);
  for (let i = 0; i < 260; i++) { const a = Math.sin(i * 12.98) * 43758.5, b = Math.sin(i * 78.23) * 24634.6; x.beginPath(); x.arc((a - Math.floor(a)) * 1024, (b - Math.floor(b)) * 320, 1 + 3 * Math.abs(Math.sin(i * 3.1)), 0, TAU); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return mat('#ffffff', { map: t, alphaTest: .45, roughness: .8 });
}
async function climb(ctx, W, P, sc) {
  const a = await person(ctx, sc.cast[0], sc.names?.[0]), G = a.G, { r, h } = DRUM, X = 1.3, top = 2 * h, zs = .28, label = sign(sc.sign || ['MAPLE SYRUP', '600 lb'], 1, .55), cols = ['#3d5563', '#465e6e', '#364c5a'];
  const put = (g, x, y, z) => { g.position.copy(W.at(x, y, z)); g.rotation.y = -W.yaw; return g; }, wall = group('barrels');       // the reserve: a wall of barrels behind, and the stack that is climbed
  for (let row = 0; row < 2; row++) for (let i = -4; i <= 4; i++) wall.add(put(drum(cols[(row * 5 + i + 9) % 3], (row + i) % 2 ? null : label), X + .95, row * h, .1 + i * (2 * r + .03)));
  wall.add(put(drum(cols[0], label), X, 0, zs), put(drum(cols[2], label), X, 0, zs + 2 * r + .05), put(drum(cols[1]), X, 0, zs + 4 * r + .1)); ctx.scene.add(wall);
  { const y = .07, wd = [0, 1, 2].map(k => mat(['#6b5139', '#5c4530', '#775b40'][k], { map: grain(k), roughness: .95 })), dk = mat('#3f2d1c', { roughness: .95 }), yd = group('yard boards');      // boards laid over the mud up to the stack, an empty barrel on its side, a pallet with spare lids: the near half of the yard is not bare
    for (let i = 0; i < 6; i++) for (let k = 0; k < 3; k++) { const L = 2.3, o = [0, -.7, -.25][i % 3]; const m = add(yd, 'board', box(L - .03, .035, .235), wd[(i * 2 + k) % 3], .72 - L / 2 - k * L + (k ? o : o / 2), y + .012 * ((i + k) % 2), -.72 + i * .25); m.rotation.y = .012 * Math.sin(i * 5 + k * 3); }
    for (let k = 0; k < 7; k++) add(yd, 'board', box(.1, .06, 1.6), dk, .4 - k * 1.05, y - .045, -.09);
    const tinm = mat('#8b979c', { metalness: .5, roughness: .45, side: THREE.DoubleSide }), rope = mat('#b9975c', { roughness: .95 });
    for (const [x, z, k] of [[-.55, .95, 1], [-1.0, 1.12, .9]]) { const b = group('bucket'); add(b, 'bucket', new THREE.CylinderGeometry(.15, .11, .27, 28, 1, true), tinm, 0, .135); add(b, 'bucket', cyl(.11, .11, .012), tinm, 0, .008); for (const y of [.265, .19]) add(b, 'bucket', new THREE.TorusGeometry(y > .2 ? .15 : .138, .007, 8, 30).rotateX(Math.PI / 2), tinm, 0, y); add(b, 'bucket', new THREE.TorusGeometry(.15, .006, 8, 30, Math.PI).rotateX(.9), dk, 0, .25); b.position.set(x, .02, z); b.scale.setScalar(k); b.rotation.y = k * 2; yd.add(b); }
    for (let i = 0; i < 5; i++) add(yd, 'rope', new THREE.TorusGeometry(.17 - .012 * i, .018, 8, 36).rotateX(Math.PI / 2), rope, -1.75, .05 + .03 * i, .98);
    for (let i = 0; i < 5; i++) add(yd, 'pallet', box(.13, .03, .9), wd[i % 3], -1.75 + i * .19, .15, -1.35); for (const z of [-1.72, -1.35, -.98]) add(yd, 'pallet', box(.9, .1, .08), dk, -1.37, .085, z);
    for (const [x, z, q] of [[-1.42, -1.42, 0], [-1.36, -1.36, 1], [-1.45, -1.33, 2]]) { add(yd, 'lid', cyl(r, r, .022, 32), mat(cols[q], { metalness: .35, roughness: .5 }), x, .178 + q * .026, z); add(yd, 'lid', new THREE.TorusGeometry(r, .013, 8, 36).rotateX(Math.PI / 2), mat('#2b3640', { metalness: .5, roughness: .45 }), x, .186 + q * .026, z); }
    yd.position.copy(W.at(0, 0, 0)); yd.rotation.y = -W.yaw; ctx.scene.add(yd); }
  const empty = drum('#5d7889', null); add(empty, 'barrel', new THREE.CylinderGeometry(r + .003, r + .003, h * .2, 24, 1, true, -.72, 1.44), stencil('EMPTY'), 0, h * .56).rotation.y = -Math.PI / 2;
  const paper = group('paper label'), worn = group('label on it'), pp = label.clone(); pp.side = THREE.DoubleSide; add(paper, 'paper label', new THREE.CylinderGeometry(r + .0085, r + .0085, h * .31, 24, 1, true, -.76, 1.52), pp, 0, 0).rotation.y = -Math.PI / 2; const HY = .108, HZ = .17; for (const m of paper.children) { const q = m.clone(); q.position.set(0, -HY, -HZ); worn.add(q); } worn.position.set(0, h * .5 + HY, HZ); empty.add(worn); ctx.scene.add(paper);      // the paper label comes off as the barrel rocks: under it stands what is in it
  empty.name = 'empty barrel'; empty.rotation.order = 'YXZ'; ctx.scene.add(empty);
  // the ladder stands before the left side of the stack, its rails go on over the top as a loft ladder's do; it is turned a little, so the climber's face is seen
  const nrm = V(.2, 0, -.98).normalize(), sp = h / 2.5, n = Math.round(top / sp), foot = V(X - .02, 0, zs - r - .1), lean = y => nrm.clone().multiplyScalar(.36 * Math.max(-.25, 1 - y / top)), rung = i => foot.clone().add(V(0, (i + 1) * sp, 0)).add(lean((i + 1) * sp)), lat = V(nrm.z, 0, -nrm.x), wp = v => W.at(v.x, v.y, v.z), o0 = W.at(0, 0, 0);
  const lad = group('ladder'), wood = mat('#b98b4e', { roughness: .85 });
  const bar = (p, q, rad) => { const A0 = wp(p), B0 = wp(q), m = add(lad, 'ladder', cyl(rad, rad, A0.distanceTo(B0), 10), wood); m.position.copy(A0).lerp(B0, .5); m.quaternion.setFromUnitVectors(V(0, 1, 0), B0.sub(A0).normalize()); };
  for (const s of [-1, 1]) bar(foot.clone().addScaledVector(lat, .22 * s).add(lean(0)), foot.clone().addScaledVector(lat, .22 * s).setY((n + 1.2) * sp).add(lean((n + 1.2) * sp)), .021);
  for (let i = 0; i < n; i++) bar(rung(i).addScaledVector(lat, -.195), rung(i).addScaledVector(lat, .195), .016);
  ctx.scene.traverse(m => { if (m.isMesh && m.material?.color?.getHexString() === '151413') m.visible = false; });      // the yard's own sign, a tractor, has nothing to do with syrup
  ctx.scene.add(lad); ctx.scene.updateMatrixWorld(true);
  const stand = wp(V(X, top, zs)), L = { rungs: Array.from({ length: n }, (_, i) => wp(rung(i))), normal: W.dir(nrm.x, 0, nrm.z), foot: wp(foot.clone().add(lean(0))), top: stand }, yEnd = A.climbEnd(L);
  // the empty barrel tips over its bottom edge to one side and the other, damped, from the moment the weight is on it; it stands on the full one below
  const OFF = 4.85, T0 = 3.05, tilt = u => u < T0 ? 0 : .22 * Math.sin(TAU * (u - T0) / 1.28) * Math.exp(-.45 * (u - T0));
  const rock = (u, p) => { const q = tilt(u), ez = zs + (Math.sign(q) || 1) * r * .96, c = Math.cos(q), s = Math.sin(q), y = p.y - h, z = p.z - ez; return V(p.x, h + y * c - z * s, ez + y * s + z * c); };   // tilt > 0: over to the right
  const ex = W.dir(1, 0, 0), ez = W.dir(0, 0, 1), onTop = (u, p) => { const l = p.clone().sub(o0); return wp(rock(u, V(l.dot(ex), l.y, l.dot(ez)))); };
  const face = yawTo(V(), W.dir(-.82, 0, .57)), E = expr([[0, 'effort'], [2.1, 'calm'], [3.1, 'scared'], [4.45, 'worry'], [4.95, 'think'], [5.4, 'surprise']], 1);
  // both hands go up the rails (a fist round an upright, as people climb a loft ladder; the pack's climb takes the rungs), the knees a little straighter than the pack's
  const RAIL = {}, CAP = (n + .9) * sp, handY = (f, v) => { const k = Math.floor(v), odd = k % 2, q = 2 * (k - odd) / 2, up = f === 'L' ? odd : 1 - odd, a = f === 'L' ? 6 + q : 5 + q + 2 * odd, y0 = i => Math.min(i * sp - .3, CAP); return lerp(y0(a), y0(a + 2 * up), up ? ss(seg(v - k, .02, .98)) : 0); }, railHands = (S, v = 9) => { const J = R6.solve(G, S), H = {}; for (const f of ['L', 'R']) { const p0 = foot.clone().addScaledVector(lat, RAIL[f] ??= wp(foot.clone().add(lat)).distanceTo(J['sh' + f]) < wp(foot.clone().sub(lat)).distanceTo(J['sh' + f]) ? .22 : -.22), y = handY(f, v), out = lat.clone().multiplyScalar(Math.sign(p0.clone().sub(foot).dot(lat)) * .026), q = d => wp(p0.clone().add(out).setY(y + d).add(lean(y + d)));      // the palm on the outer side of the rail
    H[f] = { bar: { a: q(-.2), b: q(.2) }, p: q(0), kind: 'grip', poleB: [-.5, .8, -.3] }; } return H; };
  const raise = (S, k) => { const p = V().copy(S.pos.isVector3 ? S.pos : V(...S.pos)); p.y += .1 * k; p.add(W.dir(nrm.x * .05 * k, 0, nrm.z * .05 * k)); return { ...S, pos: p }; }, topHands = railHands(raise(A.climb(G, L, yEnd + sp, { railW: .22 }), 1));
  const pose = (u, t) => {
    if (u < 1.35) { const st = yEnd / (sp), v0 = st * clamp(.18 + .82 * u / 1.35), n0 = Math.floor(v0), C = raise(A.climb(G, L, sp * Math.min(st, n0 + ss(seg(v0 - n0, .45, 1))), { railW: .22 }), 1);      // rung by rung: a moment with both boots down, then the next step
      return { ...C, hands: railHands(C, v0) }; }
    const v = seg(u, 1.35, 2.35), O = raise(A.stepOff(G, L, v, { face, railW: .22 }), 1 - ss(seg(u, 1.35, 1.85)) + 3 * R6.bump(u, 1.73, 2.35)), go = ss(seg(v, .7, .93)), rh = v <= .35 ? railHands(O) : topHands, S0 = { ...O, hands: { L: mix(rh.L, A.REST, go), R: mix(rh.R, A.REST, go) } }; if (u < 2.35) return S0;
    const S = style(P, R6.stand(G, stand.toArray(), face, t, { seed: 1, stagger: .02 }), t), q = tilt(u), k = ss(seg(u, 2.35, 2.55)), wob = ss(seg(u, 3.05, 3.3)) * (1 - ss(seg(u, 4.4, 4.9))), knock = ss(seg(u, 4.75, 5.2));
    S.pos = onTop(u, stand); for (const f of ['L', 'R']) S.feet[f] = { ...S.feet[f], p: onTop(u, S.feet[f].p.clone().setY(stand.y)) };
    S.crouch += lerp(0, -.07, wob) - .1 * knock; S.roll = (S.roll || 0) - 1.5 * q; S.lean = lerp(.02, -.05, wob) + .3 * knock; S.head = { tilt: 1.2 * q, pitch: 0, yaw: 0 };
    const sw = .3 * Math.sin(TAU * (u - T0) / 1.28 + .5) * wob; S.hands = {};       // the arms go out and balance
    for (const f of ['L', 'R']) S.hands[f] = mix(mix((S0.hands || {})[f] || A.REST, HIP, k), { a: [.25, .86, .05 + (f === 'L' ? sw : -sw)], kind: 'open', poleB: [-.4, .3, -.6] }, wob);
    if (u > 4.6) S.lookAt = wp(V(X - .6, .2, zs + .1));
    return S;
  };
  let cur = null;
  return {
    beats: BEATS, centre: [X - .15, -.08], wide: 1.3, follow: u => ({ y: lerp(-.1, .28, ss(seg(u, 0, 2.5))), z: .06 }), holds: () => 0,
    update(u, t) { const p = rock(u, V(X, h, zs)); empty.position.copy(wp(p)); empty.rotation.set(tilt(u), -W.yaw, 0); empty.updateMatrixWorld(true); cur = talk(pose(u, t), E(u));
      { const v = Math.max(0, u - OFF), th = -.95 * ss(seg(u, OFF - .75, OFF - .25)) - .06 * Math.sin((u - OFF) * 14) * seg(u, OFF - .5, OFF - .25), on = rock(OFF, V(X, h * 1.5 + HY - HY * Math.cos(th) + HZ * Math.sin(th), zs + HZ - HY * Math.sin(th) - HZ * Math.cos(th))), k = clamp(v / .4), sf = lerp(1, .25, ss(seg(k, .4, 1))), y = lerp(on.y, .102 + (r + .0085) * sf, k * k); paper.visible = v > 0; worn.scale.setScalar(v > 0 ? 1e-4 : 1); worn.rotation.set(th, 0, 0);      /* first it hangs by one corner and swings */ /* it lands on the boards and lies there almost flat */ paper.scale.set(sf, 1, 1); paper.position.copy(wp(V(lerp(on.x - .1 * ss(clamp(v / .12)), .5, k), y, lerp(on.z, .01, k)))); paper.rotation.set((tilt(OFF) + th) * (1 - k), -W.yaw, 1.57 * ss(k), 'YXZ'); paper.updateMatrixWorld(true); } a.draw(cur, { t }); },
    subjects: () => [sub(a, cur.pos, true)], contacts: () => [], focus: () => a.J.Hc,
    staging: inv => ({ air: [{ who: a.def.name, t0: 0, t1: inv(2.35), why: 'climbs a ladder: the balls of the feet on the rungs, the heels over nothing' }], free: [{ match: 'empty barrel', t0: inv(2.9), t1: 99, why: 'an empty barrel rocks under the weight of the person who steps on it' }, { match: 'paper label', t0: inv(2.9), t1: 99, why: 'a loose paper label comes off the rocking barrel and falls' }], pops: [{ match: 'paper label', t0: inv(4.7), t1: inv(5.05), why: 'until then it is the label on the barrel' }],
      grips: [[.12, 'climbs'], [.6, 'hand over hand'], [1.15, 'hand over hand'], [1.6, 'steps off']].map(([u, ev]) => ({ who: a.def.name, t: inv(u), prop: 'ladder', ev })) }),
  };
}

// ═══ alone: one person at a running machine; what was in the pocket has melted ═══
function radarSet() {
  const g = group('radar set'), grey = mat('#5d6b62', { metalness: .3, roughness: .55 }), dark = mat('#2c332f', { metalness: .3 }), br = metal('#c98a45', .3), st = metal('#aeb6b8', .35);
  add(g, 'radar set', box(.52, 1.02, .6), grey, 0, .55); add(g, 'radar set', box(.56, .05, .64), dark, 0, 1.075); add(g, 'radar set', box(.56, .05, .64), dark, 0, .025);
  // the front looks to -x (the camera): a round screen, a row of knobs, a grille
  const scr = add(g, 'radar screen', new THREE.CircleGeometry(.15, 40).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0b2a18', emissive: '#1f9a52', emissiveIntensity: .55, roughness: .25 }), -.264, .78, .06);
  add(g, 'radar set', new THREE.TorusGeometry(.155, .017, 10, 40).rotateY(Math.PI / 2), dark, -.264, .78, .06);
  const arm = group('radar sweep'); arm.position.set(-.268, .78, .06); add(arm, 'radar sweep', box(.002, .14, .008), new THREE.MeshStandardMaterial({ color: '#8dffb4', emissive: '#6dffa0', emissiveIntensity: 1 }), 0, .07); g.add(arm);
  for (let i = 0; i < 4; i++) add(g, 'radar set', cyl(.022, .026, .03, 16).rotateZ(Math.PI / 2), dark, -.275, .5, -.17 + i * .11);
  for (let i = 0; i < 5; i++) add(g, 'radar set', box(.01, .012, .42), dark, -.263, .18 + i * .04, 0);
  // the tube on top, a cavity magnetron: a copper block with cooling fins between the black poles of a magnet, a wave guide out to the front, two cables down; behind it a small dish that turns
  const tube = group('radar tube'), cu = metal('#d8823c', .28), fin = mat('#e0a060', { metalness: .55, roughness: .35 }), blk = mat('#23272b', { roughness: .5 }), red = mat('#c8322a', { roughness: .5 }); tube.position.set(0, 1.1, -.1);
  add(tube, 'radar tube', box(.24, .035, .3), blk, 0, .018); add(tube, 'radar tube', cyl(.075, .075, .17, 32), cu, 0, .125); for (let i = 0; i < 6; i++) add(tube, 'radar tube', cyl(.112, .112, .009, 36), fin, 0, .055 + i * .026);
  for (const y of [.25]) add(tube, 'radar tube', cyl(.05, .075, .05, 28), blk, 0, y - .015); add(tube, 'radar tube', new THREE.TorusGeometry(.14, .032, 12, 28, Math.PI).rotateY(Math.PI / 2), red, 0, .16); for (const z of [-.14, .14]) add(tube, 'radar tube', box(.064, .13, .064), z < 0 ? st : st, 0, .1, z);
  add(tube, 'radar tube', new THREE.BoxGeometry(.1, .045, .07), cu, -.13, .125); add(tube, 'radar tube', new THREE.CylinderGeometry(.085, .04, .07, 4, 1, true).rotateY(Math.PI / 4).rotateZ(Math.PI / 2), mat('#d8823c', { metalness: .55, roughness: .3, side: THREE.DoubleSide }), -.21, .125);
  const hot = add(tube, 'radar tube', new THREE.CircleGeometry(.036, 24).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ff8a2a', emissiveIntensity: 1.5 }), -.184, .125), glow = new THREE.PointLight('#ff9a4a', 1.0, 1.4, 1.8); glow.position.set(-.3, .14, 0); tube.add(glow);
  for (const [s, c] of [[-1, '#b3271f'], [1, '#22262b']]) add(tube, 'radar tube', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.03, .24, s * .02), V(.06, .3, s * .1), V(.05, .2, s * .2), V(.02, -.01, s * .19)]), 24, .011, 10), mat(c, { roughness: .5 }));
  const dish = group('radar dish'), white = mat('#e6e2d6', { roughness: .5, side: THREE.DoubleSide }); dish.position.set(.1, 1.1, .2); add(g, 'radar set', cyl(.014, .018, .3, 12), st, .1, 1.24, .2); add(dish, 'radar dish', new THREE.LatheGeometry([[.012, 0], [.07, .012], [.13, .042], [.175, .09]].map(p => new THREE.Vector2(...p)), 36).rotateZ(Math.PI / 2 + .25), white, 0, .3);
  add(dish, 'radar dish', cyl(.005, .005, .13, 8).rotateZ(Math.PI / 2 + .25), st, -.06, .315); add(dish, 'radar dish', new THREE.SphereGeometry(.016, 14, 10), red, -.125, .332); g.add(dish);
  add(g, 'radar set', new THREE.PlaneGeometry(.4, .11).rotateY(-Math.PI / 2), sign(['RADAR'], .4, .11, { bg: '#e9dfc2', ink: '#23272b', size: .72 }), -.2655, .985, 0);
  return { g, scr, arm, tube, dish };
}
// the melted sweet: a bar that hangs from the fingers and bends; what is still in the pocket is not drawn (the strip begins at the pocket's edge)
function wrapper() {      // red paper with a cream band and the word, silver foil with teeth at the open end
  const c = document.createElement('canvas'); c.width = 256; c.height = 200; const x = c.getContext('2d'); x.fillStyle = '#c22b22'; x.fillRect(0, 0, 256, 200); x.fillStyle = '#f6ead0'; x.fillRect(0, 62, 256, 92); x.fillStyle = '#e0a93a'; x.fillRect(0, 56, 256, 7); x.fillRect(0, 153, 256, 7);
  x.fillStyle = '#7d2016'; x.font = '900 66px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CHOCO', 128, 110, 236); x.fillStyle = '#e3e7ec'; x.beginPath(); x.moveTo(0, 0); for (let i = 0; i <= 12; i++) x.lineTo(i * 256 / 12, i % 2 ? 40 : 24); x.lineTo(256, 0); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function softBar() {
  const L = .19, S = .122, g = group('candy bar'), choc = new THREE.MeshPhysicalMaterial({ color: '#8e4a1e', roughness: .08, clearcoat: 1, clearcoatRoughness: .06 });      // S = how far the firm chocolate goes; below it hangs what has melted
  const mk = (w, d, m, l0, l1) => { const geo = new THREE.BoxGeometry(w, 1, d, 24, 24, 4), q = add(g, 'candy bar', geo, m); q.frustumCulled = false; q.userData = { base: geo.attributes.position.array.slice(), l0, l1 }; return q; };
  const parts = [mk(.066, .024, choc.clone(), .03, S), mk(.072, .03, mat('#d9dde2', { metalness: .6, roughness: .3 }), .03, .058), mk(.073, .031, mat('#ffffff', { roughness: .45, map: wrapper() }), -.014, .042)];
  { const q = parts[0], b = q.userData.base, C = new Float32Array(b.length); for (let i = 0; i < b.length / 3; i++) { const l = lerp(S, .03, b[i * 3 + 1] + .5), line = Math.abs(b[i * 3]) < .0016 || Math.abs(((l + .003) % .034) - .017) < .0022; C.fill(line ? .5 : 1, i * 3, i * 3 + 3); } q.geometry.setAttribute('color', new THREE.BufferAttribute(C, 3)); q.material.vertexColors = true; }      // squares
  // the melted end: one round sagging lump and three thick drops of different length, all smooth and glossy
  const lump = add(g, 'candy bar', new THREE.SphereGeometry(1, 32, 24), choc), drops = [[-.021, .0078, .05], [.003, .0098, .098], [.0225, .0066, .034]].map(([x, r, l]) => ({ x, r, l, rod: add(g, 'candy bar', new THREE.CylinderGeometry(.62, 1, 1, 20, 1), choc), tip: add(g, 'candy bar', new THREE.SphereGeometry(1, 24, 18), choc) }));
  const put = (m, x, y, a, b, c) => { m.matrixAutoUpdate = false; m.matrix.makeScale(a, b, c).setPosition(x, y, .001); m.matrixWorldNeedsUpdate = true; };      // parts of one bar, not things of their own
  const set = (bend, out, t = 0) => { const k = clamp(bend / 1.5), sag = k * clamp((out - S) / (L - S)), y0 = -Math.min(S, out);
    for (const q of parts) { const { base, l0, l1 } = q.userData, p = q.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, base[i * 3], -Math.min(lerp(l1, l0, base[i * 3 + 1] + .5), out), base[i * 3 + 2]); p.needsUpdate = true; q.geometry.computeVertexNormals(); q.geometry.computeBoundingBox(); q.geometry.computeBoundingSphere(); }
    const e = 1e-4, w = .004 * Math.sin(t * 2.1) * sag; put(lump, w * .4, y0 - .006 * sag, sag > .01 ? .0365 * (.9 + .12 * sag) : e, Math.max(e, .021 * sag), sag > .01 ? .0165 : e);
    for (const { x, r, l, rod, tip } of drops) { const h = Math.max(e, (.016 + l) * sag), a = sag > .01 ? r * (.55 + .45 * sag) : e; put(rod, x + w * .6, y0 - .012 * sag - h / 2, a * .8, h, a * .72); put(tip, x + w, y0 - .012 * sag - h, a * 1.08, a * 1.45, a * .95); } };
  set(0, L); return { g, set };
}
// a woven rug under the man and the set (it covers the hut's floor cable too), sheets of drawings and a blue tool box: colour on the brown floor
const POCKET_COL = '#41727a';
function carpet(d, w, [a, b, c, e]) {      // d along local x (away from the camera), w along local z
  const g = group('rug'), cv = document.createElement('canvas'); cv.width = 512; cv.height = 640; const x = cv.getContext('2d'); x.fillStyle = a; x.fillRect(0, 0, 512, 640);
  for (const [m, col] of [[14, c], [26, b], [70, c], [78, e]]) { x.fillStyle = col; x.fillRect(m, m, 512 - 2 * m, 640 - 2 * m); }
  for (let i = 0; i < 9; i++) for (let j = 0; j < 12; j++) if (i === 0 || j === 0 || i === 8 || j === 11) { x.fillStyle = '#e8d6a4'; x.beginPath(); const px = 48 + i * 52, py = 48 + j * 49.5; x.moveTo(px, py - 14); x.lineTo(px + 12, py); x.lineTo(px, py + 14); x.lineTo(px - 12, py); x.fill(); }
  for (const [r, col] of [[150, c], [138, b], [80, '#e8d6a4'], [68, a]]) { x.fillStyle = col; x.beginPath(); x.moveTo(256, 320 - r * 1.25); x.lineTo(256 + r, 320); x.lineTo(256, 320 + r * 1.25); x.lineTo(256 - r, 320); x.fill(); }
  x.fillStyle = 'rgba(0,0,0,.02)'; for (let y = 0; y < 640; y += 16) x.fillRect(0, y, 512, 8); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  add(g, 'rug', box(d, .024, w), mat(b, { roughness: 1 }), 0, .012); add(g, 'rug', new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), mat('#dcdcdc', { map: t, roughness: 1 }), 0, .0255); return g;
}
function hutFloor(W) {
  const g = group('hut floor'), r0 = carpet(2.5, 2.9, ['#23466b', '#8e2f33', '#d9b45a', '#2f5f86']); r0.position.set(.52, 0, -.02); g.add(r0);
  const d = document.createElement('canvas'); d.width = 512; d.height = 360; const y = d.getContext('2d'); y.fillStyle = '#2f6fa8'; y.fillRect(0, 0, 512, 360); y.strokeStyle = '#e6f0fa'; y.lineWidth = 3; y.strokeRect(14, 14, 484, 332); y.beginPath(); y.arc(180, 180, 90, 0, TAU); y.moveTo(230, 180); y.arc(180, 180, 50, 0, TAU); y.moveTo(60, 180); y.lineTo(300, 180); y.moveTo(180, 60); y.lineTo(180, 300); y.stroke(); y.lineWidth = 2; for (let i = 0; i < 7; i++) y.strokeRect(330, 60 + i * 34, 130 - 12 * (i % 3), 14);
  const b = new THREE.CanvasTexture(d); b.colorSpace = THREE.SRGBColorSpace; b.anisotropy = 8; for (const [px, pz, r, k] of [[-1.2, -.62, 1.9, 0], [-1.55, -.12, 1.35, 1], [-2.2, -.95, 1.7, 2]]) { const q = add(g, 'drawing', new THREE.PlaneGeometry(.62, .44, 8, 1), mat('#ffffff', { map: b, roughness: .9, side: THREE.DoubleSide }), px, .006 + .004 * k, pz), a = q.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, .05 * Math.max(0, Math.abs(a.getX(i)) - .2) ** 1.3 * 4); q.geometry.rotateX(-Math.PI / 2).computeVertexNormals(); q.rotation.y = r - Math.PI; }
  const blue = mat('#2f62a0', { metalness: .3, roughness: .45 }), dk = mat('#1f2a38', { metalness: .4 }), bx = group('tool box'); add(bx, 'tool box', box(.26, .2, .5), blue, 0, .1); add(bx, 'tool box', box(.28, .025, .52), dk, 0, .2); add(bx, 'tool box', new THREE.TorusGeometry(.1, .012, 10, 24, Math.PI).rotateY(Math.PI / 2), dk, 0, .21); for (const z of [-.15, .15]) add(bx, 'tool box', box(.02, .05, .05), metal('#d9b45a', .35), -.135, .175, z); bx.position.set(-.95, 0, .55); bx.rotation.y = .35; g.add(bx);
  g.position.copy(W.at(0, 0, 0)); g.rotation.y = -W.yaw; return g;
}
async function alone(ctx, W, P, sc) {
  const a = await person(ctx, sc.cast[0], sc.names?.[0]), G = a.G, M = radarSet(), B = softBar(), pos = W.at(1.12, 0, -.46), yaw = yawTo(V(), W.dir(-.72, 0, .69)), side = ST.camSide(pos, yaw, W.at(-4, 1.5, 0)), far = side === 'L' ? 'R' : 'L';
  M.g.position.copy(W.at(1.42, 0, .38)); M.g.rotation.y = -W.yaw - .28; B.g.scale.setScalar(1.75); M.tube.scale.setScalar(1.3); M.tube.position.copy(M.g.position); M.tube.rotation.y = M.g.rotation.y; ctx.scene.add(M.g, M.tube, B.g, hutFloor(W)); ctx.scene.updateMatrixWorld(true);
  const flat = c => new THREE.MeshBasicMaterial({ color: c }), patch = group('coat pocket'); add(patch, 'coat pocket', box(.212, .172, .004), flat('#1d1722')); add(patch, 'coat pocket', box(.196, .156, .008), flat(POCKET_COL)); add(patch, 'coat pocket', box(.196, .01, .0095), flat('#1d1722'), 0, .052); a.prox.add(patch);      // a patch pocket before the bar: the bar sticks out of it
  { const l = new THREE.PointLight('#ffe2b4', 3, 2.2, 1.5); l.position.copy(W.at(.6, 1.75, .35)); ctx.scene.add(l); const c = new THREE.PointLight('#bcd8ff', .8, 6, 1.5); c.position.copy(W.at(2.0, 1.9, -1.3)); ctx.scene.add(c); }      // a small work lamp over the set only: the hut keeps the light of its look (lookcheck: within a fifth of the look frame)
  const POSE = A.REST, BY = { chest: [.1, .26, -.35], kind: 'fist', palmB: [-.6, -.7, 0], poleB: [-.35, 1, .1] }, tubeY = M.g.position.y, tubeEye = W.at(.72, 1.25, .36), pinch = { kind: 'fist', palmB: [-.4, -1, 0], poleB: [-.5, .9, -.2] };
  const INP = { ...pinch, chest: [.215, .15, -.33] }, NEAR = { ...pinch, chest: [.27, .2, -.28] }, OUT = { ...pinch, chest: [.33, .2, -.16] }, UP = { ...pinch, chest: [.3, .64, -.22], poleB: [-.4, .8, -.5] }, CHIN = { ...LAP, chest: [.25, .02, -.02] };
  const E = expr([[0, 'calm'], [1.9, 'think'], [3.3, 'worry'], [4.2, 'surprise'], [5.0, 'think'], [5.3, 'surprise'], [5.7, 'grin']], 1), palmOf = (S, h) => R6.solve(G, { ...S, hands: { [side]: h } })['pa' + side];
  let grip = null;
  return {
    beats: BEATS, centre: [1.2, -.12], wide: 1.04, follow: u => ({ y: lerp(.12, -.06, seg(u, .7, 2.6)), z: lerp(.26, -.1, seg(u, .4, 3.6)) }), holds: () => 0,
    update(u, t) {
      const S = style(P, R6.stand(G, pos.toArray(), yaw, t, { seed: 1 }), t), k = ss(seg(u, 2.7, 3.1)) * (1 - ss(seg(u, 3.3, 4.0)));
      M.tube.position.y = tubeY + 1.1 + .0016 * Math.sin(t * 61); M.arm.rotation.x = t * 2.6; M.dish.rotation.y = .5 * Math.sin(t * .8); M.scr.material.emissiveIntensity = .55 + .08 * Math.sin(t * 9);      // it hums
      S.lean += .01 + .1 * k; S.head = { ...S.head, tilt: S.head.tilt + .05 * k };
      const inPocket = palmOf(S, INP).clone().add(W.dir(0, 0, .055)), got = ss(seg(u, 2.6, 3.0)), inside = inPocket.clone().add(W.dir(0, -.05 * (1 - got) + .008 * Math.sin(u * 9) * (1 - got), -.062 * (1 - got))), POCKET = { ...pinch, grip: inside };      // the fingers go down into the pocket beside the bar, then close on it
      const h = u < 2.7 ? mix(BY, POCKET, ss(seg(u, .1, .95))) : u < 3.8 ? mix(POCKET, OUT, ss(seg(u, 3.15, 3.8))) : mix(OUT, UP, ss(seg(u, 3.85, 4.4))); S.hands = { [side]: h, [far]: mix(POSE, CHIN, ss(seg(u, 4.95, 5.45))) };
      // the bar sticks out of the pocket until the fingers have it, then goes with them; the eyes go tube, pocket, bar, tube
      const thing = u < 3.1 ? inPocket : palmOf(S, h).clone(); S.lookAt = tubeEye.clone().lerp(thing, ss(seg(u, 1.8, 2.2))).lerp(W.at(.62, 1.22, .4), ss(seg(u, 5.0, 5.35)));      // at the set, but never past his own shoulder: a head that turns away from the camera fades into its hair colour (a grey face)
      a.draw(talk(S, E(u)), { t });
      grip = u < 3.1 ? inPocket : a.J['pa' + side].clone(); B.g.position.copy(grip).addScaledVector(a.J.Fc, .02); B.g.rotation.y = -W.yaw - Math.PI / 2 - .25; { const flat1 = ss(seg(u, 3.2, 3.7)); patch.position.copy(inPocket).add(W.dir(-.058, -.128, lerp(.024, -.022, flat1))); patch.rotation.y = B.g.rotation.y; patch.scale.x = lerp(1, .7, flat1); }      // the bar stretches the pocket; empty it lies flat
     
      B.set(1.5 * ss(seg(u, 3.4, 4.7)) + .05 * Math.sin(t * 5) * seg(u, 4, 4.6), .07 + .125 * ss(seg(u, 3.15, 3.7)), t); B.g.updateMatrixWorld(true);
    },
    subjects: () => [sub(a, pos, true)], focus: u => u < 2.2 ? a.J.Hc : grip, staging: inv => ({ free: [{ match: 'candy bar', t0: 0, t1: inv(3.1), why: 'it sticks out of the coat pocket until the hand takes it' }] }),
    contacts: u => u > 3.15 ? [{ name: `${a.def.name} ${side} ↔ candy bar`, a: a.J['pa' + side], b: B.g.position, max: .025 }] : [],
  };
}

// ═══ file: one leader sends a file of people through a doorway ═══
// a way of pale slabs to the door between low posts with chains, and flower tubs: the near half of the square is not bare paving
function approach(W, x1, zc, turned = 0) {      // turned = the way comes a little from the right (rad), about the door
  const g = group('approach'), slab = [mat('#d8c7a4', { roughness: .95 }), mat('#cbb78f', { roughness: .95 }), mat('#e0d2b2', { roughness: .95 })], iron = mat('#2a2d38', { roughness: .5, metalness: .4 }), stone = mat('#cdbb98', { roughness: .9 }), hw = .72;
  const tub = (k, c) => { const q = group('flower tub'), col = mat(['#d8343c', '#f0b02e'][c], { roughness: .8 }); add(q, 'flower tub', cyl(.25, .2, .3, 24), stone, 0, .15); add(q, 'flower tub', new THREE.TorusGeometry(.25, .025, 10, 30).rotateX(Math.PI / 2), stone, 0, .3); add(q, 'flower tub', new THREE.SphereGeometry(.23, 20, 14).scale(1, .62, 1), mat('#3f7436', { roughness: .95 }), 0, .33);
    for (let i = 0; i < 13; i++) { const a = i * 2.4, r = .2 * Math.sqrt((i + .5) / 13); add(q, 'flower tub', new THREE.IcosahedronGeometry(.036, 1), col, r * Math.cos(a), .335 + .142 * Math.sqrt(1 - (r / .235) ** 2), r * Math.sin(a)); } q.scale.setScalar(k); return q; };
  const base = add(g, 'approach', box(9.2, .012, 2 * hw), mat('#8f7a5c', { roughness: 1 }), x1 - 4.6, .008, zc); base.castShadow = false;
  for (let r = 0; r < 15; r++) for (let i = 0; i < 3; i++) { const w = [.52, .4, .52][i], z = [-.46, .02, .48][i] + (r % 2 ? .03 : -.03); const m = add(g, 'approach', box(.575, .016, w - .02), slab[(r * 2 + i * 5) % 3], x1 - .3 - r * .6, .014, zc + z); m.castShadow = false; }
  for (const s of [-1, 1]) { const z = zc + s * (hw + .2), X0 = [.35, -.65, -1.65, -2.65, -3.65];
    X0.forEach((x, i) => { add(g, 'post', cyl(.045, .055, .5, 16), iron, x, .25, z); add(g, 'post', new THREE.SphereGeometry(.065, 18, 14), iron, x, .53, z); add(g, 'post', cyl(.085, .095, .05, 18), stone, x, .025, z);
      if (i) add(g, 'chain', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(x, .44, z), V(x + .5, .2, z), V(x + 1, .44, z)), 20, .013, 8), iron); });
    if (s > 0 || !turned) for (const [x, c] of [[-.15, 0], [-2.15, 1]]) { const q = tub(1, c); q.position.set(x, 0, zc + s * (hw + .62)); g.add(q); } }
  for (const [x, z, k, c] of [[-.35, -1.5, 1.25, 0], [-1.35, -1.22, 1.1, 1], [-2.2, -.78, 1, 0]]) { const y = x - x1, a = -turned, q = tub(k, c); q.position.set(x1 + y * Math.cos(a) + (z - zc) * Math.sin(a), 0, zc - y * Math.sin(a) + (z - zc) * Math.cos(a)); g.add(q); }      // tubs on the free side
  const o = group('approach'); g.position.set(-x1, 0, -zc); o.add(g); o.position.copy(W.at(x1, 0, zc)); o.rotation.y = -W.yaw + turned; return o;
}
function townHall(sc, street) {      // the front of a brick town hall: a stone doorway, both leaves open inward, a hall behind it
  const g = group('town hall'), c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'); x.fillStyle = '#c9ab8c'; x.fillRect(0, 0, 512, 512);
  for (let r = 0; r < 16; r++) for (let i = -1; i < 5; i++) { const k = Math.abs(Math.sin(r * 12.9 + i * 78.2)); x.fillStyle = `rgb(${136 + 26 * k | 0},${72 + 16 * k | 0},${58 + 12 * k | 0})`; x.fillRect(i * 112 + (r % 2) * 56 + 3, r * 32 + 3, 106, 26); }
  const brick = (w, h) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 1.1, h / 1.1); return mat('#ffffff', { map: t, roughness: .95 }); };
  const stone = mat('#d9c9a8', { roughness: .9 }), wood = mat('#5a3420', { roughness: .6 }), dk = mat('#3c2114', { roughness: .7 }), brass = metal('#c9a24d', .35), glass = mat('#2d3b4a', { metalness: .2, roughness: .15 }), inn = mat('#7c6242', { roughness: .9 }), doors = [], H = 3.7, w = 1.16, hh = 2.16, th = .24, side = 3.2 - w / 2;
  for (const s of [-1, 1]) {
    add(g, 'wall', box(th, H, side), brick(side, H), th / 2, H / 2, s * (w / 2 + side / 2)); add(g, 'plinth', box(.08, .42, side - .1), stone, -.04, .21, s * (w / 2 + .1 + (side - .1) / 2)); add(g, 'door frame', box(th + .1, hh + .02, .15), stone, th / 2 - .05, hh / 2, s * (w / 2 + .055));
    const leaf = group('door'); add(leaf, 'door', box(w / 2 - .02, hh - .04, .05), wood, w / 4, hh / 2, 0); for (const y of [.55, 1.45]) add(leaf, 'door', box(w / 2 - .18, .62, .065), dk, w / 4, y, 0); add(leaf, 'door', new THREE.SphereGeometry(.03, 14, 10), brass, w / 2 - .1, 1.02, -s * .05); leaf.position.set(th, 0, s * (w / 2 - .01)); doors.push(leaf);
    for (const y of [1.05]) { const z = s * 1.95; add(g, 'window', box(.05, 1.25, .8), glass, -.005, y + .62, z); for (const [a, b, dy, dz] of [[1.4, .08, .62, .44], [1.4, .08, .62, -.44], [.08, .96, 0, 0], [.1, .96, 1.27, 0]]) add(g, 'window', box(.1, a, b), stone, -.04, y + dy, z + dz); add(g, 'window', box(.06, 1.25, .035), stone, -.02, y + .62, z); add(g, 'window', box(.06, .035, .8), stone, -.02, y + .8, z); }
  }
  add(g, 'wall', box(th, H - hh, w), brick(w, H - hh), th / 2, hh + (H - hh) / 2, 0); add(g, 'door frame', box(th + .14, .16, w + .42), stone, th / 2 - .06, hh + .08); add(g, 'cornice', box(.18, .12, 6.4), stone, -.05, 3.02); add(g, 'cornice', box(.34, .16, 6.7), stone, th / 2 - .1, H + .06);
  { const s = new THREE.Shape(); s.moveTo(-.3, 0); s.lineTo(1.9, 1.15); s.lineTo(4.1, 0); s.closePath(); add(g, 'roof', new THREE.ExtrudeGeometry(s, { depth: 6.7, bevelEnabled: false }).translate(0, 0, -3.35), mat('#6b5d57', { roughness: .95 }), 0, H + .14);      // a slate roof, the sky over it
    const t = new THREE.Shape(); t.moveTo(-.95, 0); t.lineTo(0, .95); t.lineTo(.95, 0); t.closePath(); add(g, 'gable', new THREE.ExtrudeGeometry(t, { depth: .3, bevelEnabled: false }).rotateY(-Math.PI / 2), stone, .12, H + .14); add(g, 'clock', cyl(.24, .24, .05).rotateZ(Math.PI / 2), mat('#f6f0dc'), -.2, H + .52); for (const [q, l, w, r0] of [[-.96, .115, .034, -.02], [1.05, .185, .022, -.02], ...Array.from({ length: 12 }, (_, k) => [k * TAU / 12, .035, k % 3 ? .012 : .02, .18])]) add(g, 'clock', box(.02, l, w), dk, -.235, H + .52 + Math.cos(q) * (r0 + l / 2), Math.sin(q) * (r0 + l / 2)).rotation.x = q; }      // ten past ten
  for (const s of [-1, 1]) { const z = s * 1.24, up = .42; add(g, 'lantern', box(.26, .035, .035), dk, -.13, 2.0 + up, z); add(g, 'lantern', box(.13, .2, .13), new THREE.MeshStandardMaterial({ color: '#ffdf9e', emissive: '#ffb347', emissiveIntensity: 1.5 }), -.25, 1.86 + up, z); add(g, 'lantern', new THREE.ConeGeometry(.12, .1, 4).rotateY(Math.PI / 4), dk, -.25, 2.01 + up, z); add(g, 'lantern', box(.15, .02, .15), dk, -.25, 1.75 + up, z); }
  add(g, 'sign', box(.05, .36, 1.5), stone, -.03, hh + .46); add(g, 'sign', new THREE.PlaneGeometry(1.42, .29).rotateY(-Math.PI / 2), sign(sc.sign || ['RATHAUS'], 1.42, .29, { size: .66 }), -.058, hh + .46);
  // the pavement before it, of the town hall's own: worn grey setts, whatever the ground of the place is
  const c2 = document.createElement('canvas'); c2.width = c2.height = 512; const y2 = c2.getContext('2d'); y2.fillStyle = '#57534d'; y2.fillRect(0, 0, 512, 512); for (let r = 0; r < 12; r++) for (let i = -1; i < 9; i++) { const k = Math.abs(Math.sin(r * 31.7 + i * 17.3)); y2.fillStyle = `rgb(${132 + 34 * k | 0},${127 + 32 * k | 0},${118 + 30 * k | 0})`; y2.fillRect(i * 64 + (r % 2) * 32 + 3, r * 42.67 + 3, 57, 36); }
  const pt = new THREE.CanvasTexture(c2); pt.colorSpace = THREE.SRGBColorSpace; pt.wrapS = pt.wrapT = THREE.RepeatWrapping; pt.repeat.set(5, 8); pt.anisotropy = 8; if (!street) add(g, 'pavement', new THREE.PlaneGeometry(7, 11).rotateX(-Math.PI / 2), mat('#ffffff', { map: pt, roughness: .95 }), -3.4, .012);
  const D = 4.2, hw = 2.6; add(g, 'hall', box(D, .04, 2 * hw), mat('#8a7a62'), th + D / 2, -.012); add(g, 'hall', box(D, .06, 2 * hw), inn, th + D / 2, 2.75); add(g, 'hall', box(.06, 2.75, 2 * hw), inn, th + D, 1.37);
  for (const s of [-1, 1]) add(g, 'hall', box(D, 2.75, .06), inn, th + D / 2, 1.37, s * hw); add(g, 'hall lamp', new THREE.SphereGeometry(.1, 20, 14), new THREE.MeshStandardMaterial({ color: '#ffe9bd', emissive: '#ffc873', emissiveIntensity: .95 }), th + 2.6, 2.35);
  for (const s of [-1, 1]) { const z = s * 2.35; add(g, 'planter', box(.42, .4, .8), stone, -.36, .2, z); for (const [a, b, r] of [[0, -.22, .2], [.02, .2, .22], [-.04, 0, .26]]) add(g, 'planter', new THREE.IcosahedronGeometry(r, 3), mat('#4c7a3c', { roughness: .95 }), -.36 + a, .5 + r * .4, z + b); }      // box trees at both sides
  const l = new THREE.PointLight('#ffd08a', 5, 6, 1.6); l.position.set(th + 2.2, 2.1, 0); g.add(l); return { g, doors };
}
async function file(ctx, W, P, sc) {
  const [lead, ...men] = await Promise.all(sc.cast.map((k, i) => person(ctx, k, sc.names?.[i]))), X = 2.35, zc = .12, { g: D, doors } = townHall(sc, W.id === 'town_square'); D.position.copy(W.at(X, 0, zc)); D.rotation.y = -W.yaw; ctx.scene.add(D, approach(W, X - .1, zc, Math.atan(.3))); D.updateMatrixWorld(true); for (const d of doors) { d.applyMatrix4(D.matrixWorld); ctx.scene.add(d); } ctx.scene.updateMatrixWorld(true);
  // the way: up the slabs from the square, a little from the right, straight in through the door and on into the hall (s = metres along local x). One pace length, two paces apart: they march in step
  const GAP = .6, NEXT = 2 * GAP, x0 = -3, path = s => { const x = x0 + s; return W.at(x, 0, zc + .3 * Math.max(0, 2.0 - x)).toArray(); };
  const pos = W.at(1.12, 0, -.68), yaw = yawTo(V(), W.dir(-.86, 0, .5)), arm = ST.camSide(pos, yaw, W.at(1.12, 0, 4)), E = expr([[0, 'yell'], [.9, 'proud'], [2.6, 'yell'], [3.4, 'smug'], [4.6, 'proud']], 1);
  ctx.scene.add(new THREE.HemisphereLight('#fff3e0', '#e6b48c', 1.8));      // the front lies in the shade: light from the square, so the brick reads on a phone
  let S = [];
  return {
    beats: BEATS, centre: [1.45, 0], wide: 1.5, follow: u => ({ y: lerp(.12, .24, ss(seg(u, 1, 5))), z: lerp(.28, .1, ss(seg(u, 1, 5))) }), holds: () => 0,
    update(u, t) {
      const run = .95 - x0 + .53 * u, C = { ...style(P, { ...R6.stand(lead.G, pos.toArray(), yaw, t, { seed: 1 }), lean: -.02 }, t), hands: { L: HIP, R: HIP } }, beat = .1 * Math.sin(TAU * run / GAP);
      // the captain's orders: he waves them up the way, his arm sweeps to the door and beats the step, then both fists on the hips, chin up
      const goal = W.at(-.1, 1.2, .95).lerp(W.at(2.3, 1.3 + beat, .02), ss(seg(u, 1.5, 2.4))), done = ss(seg(u, 4.3, 4.9));
      const Q = A.over(C, { hands: A.point(goal, { side: arm, k: ss(seg(u, .1, .6)) * (1 - done) }).hands }); Q.lean = (Q.lean || 0) - .05 * done; Q.lookAt = u > 4.4 ? null : W.at(-.2, 1.4, 1.0).lerp(W.at(1.5, 1.35, .5), ss(seg(u, 1.4, 2.6))); lead.draw(talk(Q, E(u)), { t });
      S = men.map((p, i) => { const s = run - i * NEXT, c = .16 * Math.cos(TAU * s / GAP), Z = { ...R6.walk(p.G, path, s, { stride: GAP, lean: .01, crouch: .985, amp: .8 }), E: R6.expr(['deadpan', 'calm', 'worry', 'deadpan'][i % 4]) }; Z.hands = { L: { a: [.07 - c, .17, -1.03] }, R: { a: [.07 + c, .17, -1.03] } };
        p.draw(Z, { t }); return Z; });
    },
    subjects: () => [sub(lead, pos, true), ...men.map((p, i) => sub(p, S[i].pos, false))], contacts: () => [], focus: () => lead.J.Hc.clone().lerp(W.at(1.5, 1.2, .35), .35), staging: () => ({}),
  };
}

// ═══ chain: three people in a row, one small thing on a string from hand to hand, into a pot ═══
function silkBag() {      // the origin is the paper tag: the fist closes round it, the string and the bag hang under it
  const g = group('silk bag'), silk = new THREE.MeshPhysicalMaterial({ color: '#c02c4e', roughness: .38, sheen: 1, sheenColor: new THREE.Color('#ffb0c0'), sheenRoughness: .3, side: THREE.DoubleSide }), gold = mat('#e8c25a', { metalness: .3, roughness: .5 });
  const s = new THREE.LatheGeometry([[0, -.062], [.026, -.06], [.044, -.045], [.052, -.02], [.047, .006], [.03, .028], [.013, .04], [.012, .046], [.022, .06], [.031, .074]].map(q => new THREE.Vector2(...q)), 64), p = s.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .13 * seg(y, -.03, .035) * Math.sin(Math.atan2(z, x) * 11); p.setXYZ(i, x * k, y, z * k); } s.computeVertexNormals();      // folds run into the neck
  add(g, 'handle', box(.014, .088, .05), mat('#f3ead2', { roughness: .7 }), 0, -.022); add(g, 'silk bag', new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, -.06, 0), V(.002, -.082, .007), V(-.001, -.112, -.005), V(0, -.147, 0)]), 20, .0024, 8), mat('#fbf3dc', { roughness: .8 })); add(g, 'silk bag', s, silk, 0, -.19); for (const y of [-.15, -.144]) add(g, 'silk bag', new THREE.TorusGeometry(.0145, .0042, 8, 24).rotateX(Math.PI / 2), gold, 0, y);
  return g;
}
function tin() {
  const g = group('tin'), gold = metal('#d6a848', .3); add(g, 'tin', new THREE.CylinderGeometry(.115, .115, .2, 32, 1, true), mat('#1f5a4a', { metalness: .45, roughness: .4, side: THREE.DoubleSide }), 0, .1); add(g, 'tin', cyl(.112, .112, .05), mat('#3a2b18'), 0, .03);
  for (const y of [.008, .196]) add(g, 'tin', new THREE.TorusGeometry(.116, .006, 8, 36).rotateX(Math.PI / 2), gold, 0, y); add(g, 'tin', new THREE.CylinderGeometry(.1165, .1165, .1, 20, 1, true, -.75, 1.5), sign(['TEA'], .17, .1, { size: .6 }), 0, .1).rotation.y = -Math.PI / 2;
  return g;
}
function teapot() {
  const g = group('teapot'), c = mat('#f1ede2', { roughness: .25 }), b = mat('#3d6fa8', { roughness: .3 }), prof = [[.07, 0], [.12, .03], [.142, .08], [.135, .13], [.1, .168], [.086, .178]].map(p => new THREE.Vector2(...p)), tube = (P, r, m) => add(g, 'teapot', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map(p => V(...p))), 22, r, 12), m);
  add(g, 'teapot', new THREE.LatheGeometry(prof, 40), mat('#f1ede2', { roughness: .3, side: THREE.DoubleSide })); add(g, 'teapot', cyl(.07, .07, .008), c, 0, .004); add(g, 'tea water', cyl(.095, .095, .004), mat('#a8622a', { roughness: .15 }), 0, .15);
  add(g, 'teapot', new THREE.TorusGeometry(.086, .008, 10, 36).rotateX(Math.PI / 2), b, 0, .18); add(g, 'teapot', new THREE.TorusGeometry(.144, .006, 8, 44).rotateX(Math.PI / 2), b, 0, .085);
  tube([[0, .07, .12], [0, .09, .19], [0, .16, .215], [0, .185, .24]], .019, c); tube([[0, .15, -.115], [0, .16, -.2], [0, .09, -.215], [0, .045, -.13]], .012, b); return g;
}
function table(name, h, w = .42) {
  const g = group(name), t = mat('#8a5a32'), k = mat('#5e3a1c'); add(g, name, box(w, .045, w), t, 0, h - .0225); add(g, name, box(w - .06, .07, w - .06), k, 0, h - .08);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, name, box(.045, h - .045, .045), k, x * (w / 2 - .05), (h - .045) / 2, z * (w / 2 - .05)); return g;
}
function chest() {      // a tea chest: plywood, tin edges, a stencil
  const g = group('tea chest'), t = metal('#8d9296', .5), w = .56, h = .52; add(g, 'tea chest', box(w, h, w), mat('#b48a55', { roughness: .9 }), 0, h / 2);
  for (const x of [-1, 1]) for (const z of [-1, 1]) add(g, 'tea chest', box(.05, h + .01, .05), t, x * (w / 2 - .02), h / 2, z * (w / 2 - .02));
  for (const y of [.02, h - .02]) for (const k of [-1, 1]) { add(g, 'tea chest', box(w + .01, .045, .05), t, 0, y, k * (w / 2 - .02)); add(g, 'tea chest', box(.05, .045, w + .01), t, k * (w / 2 - .02), y, 0); }
  add(g, 'tea chest', new THREE.PlaneGeometry(.4, .24).rotateY(-Math.PI / 2), sign(['CEYLON', 'TEA'], .4, .24, { bg: '#b48a55', ink: '#3a2415', size: .34 }), -w / 2 - .004, h / 2); return g;
}
async function chain(ctx, W, P, sc) {
  const [a, b, c] = await Promise.all(sc.cast.map((k, i) => person(ctx, k === 'tycoon' ? 'tycoon/merchant' : k, sc.names?.[i]))), bag = silkBag(), pA = V(1.460, 0, -0.850), pB = V(1.160, 0, 0.010), pC = V(0.860, 0, 0.870), e = pC.clone().sub(pA).normalize(), n = V(e.z, 0, -e.x);      // e along the chain (each one nearer to the camera), n away from the camera
  const wp = v => W.at(v.x, v.y, v.z), D = (x, y, z) => W.dir(n.x * x + e.x * z, y, n.z * x + e.z * z), A0 = wp(pA), B0 = wp(pB), C0 = wp(pC), hs = p => .84 * shoulderY(p.G), mid = (p, q, P0, Q0, k = .5) => P0.clone().lerp(Q0, k).add(V(0, Math.min(hs(p), hs(q)), 0)), m1 = mid(a, b, A0, B0, 0.5).add(W.dir(-0.18, -0.04, 0)), m2 = mid(b, c, B0, C0, 0.5).add(W.dir(-0.14, 0, 0));
  const hT = Math.min(.6, crateY(a.G)), hP = Math.min(.56, crateY(c.G)), pT = V(1.040, 0, -0.970), pP = V(0.450, 0, 0.620);
  for (const [o, p, y] of [[table('counter', hT), pT, 0], [table('kitchen table', hP), pP, 0], [tin(), pT, hT], [teapot(), pP, hP]]) { o.position.copy(wp(V(p.x, y, p.z))); o.rotation.y = -W.yaw; ctx.scene.add(o); }
  bag.userData.szGrip = 'handle'; bag.scale.setScalar(1.5); ctx.scene.add(bag); ctx.scene.updateMatrixWorld(true);
  ctx.scene.traverse(m => { if (m.name === 'floor' && m.material?.roughnessMap) { m.material.roughnessMap = null; m.material.roughness = .78; m.material.envMapIntensity = .35; const old = m.material.onBeforeCompile; m.material.onBeforeCompile = (sh, r) => { old.call(m.material, sh, r); sh.fragmentShader = sh.fragmentShader.replace('kr / kw * kF', 'min(kr / kw, vec3(.9)) * kF'); }; m.material.needsUpdate = true; } });      // satin tiles: the window's mirror image was a white blob between their feet
  for (const k of ['fortMap', 'banner']) { const o = ctx.scene.getObjectByName(k); if (o) o.visible = false; }      // a fortress map and a crown have no place at a tea merchant's
  for (const [x, y, z, r, k] of [[1.8, 0, -1.42, .12, 1], [1.77, .52, -1.4, -.1, .86], [1.15, 0, -1.38, .2, .9], [-.1, 0, -.3, .25, .8]]) { const q = chest(); q.position.copy(wp(V(x, y, z))); q.rotation.y = -W.yaw + r; q.scale.setScalar(k); ctx.scene.add(q); }
  { const g = group('tea room floor'), k = carpet(2.3, 2.6, ['#6d5650', '#56606c', '#b3a687', '#7a6660']); k.position.set(-.9, 0, .1); g.add(k);      // a carpet and open sacks of tea on the near half of the floor
    const jute = mat('#b89a6a', { roughness: 1, side: THREE.DoubleSide }), leaf = mat('#3a2a1c', { roughness: 1 }); for (const [x, z, q] of [[-.4, .8, .85]]) { const b = group('tea sack'), p = [[.02, 0], [.2, .01], [.235, .1], [.225, .26], [.19, .36], [.2, .4], [.225, .405], [.23, .38]].map(v => new THREE.Vector2(...v)), l = add(b, 'tea sack', new THREE.LatheGeometry(p, 40), jute), a = l.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { const t = Math.atan2(a.getZ(i), a.getX(i)), f = 1 + .035 * Math.sin(t * 5 + z * 9) + .02 * Math.sin(t * 11); a.setX(i, a.getX(i) * f); a.setZ(i, a.getZ(i) * f); } l.geometry.computeVertexNormals(); add(b, 'tea sack', new THREE.SphereGeometry(.172, 24, 12).scale(1, .3, 1), leaf, 0, .355); b.position.set(x, 0, z); b.scale.setScalar(q); g.add(b); }
    g.position.copy(wp(V())); g.rotation.y = -W.yaw; ctx.scene.add(g); }
  { const m = add(ctx.scene, 'floor joints', new THREE.PlaneGeometry(9, 9).rotateX(-Math.PI / 2), mat('#5d5348', { roughness: 1 })); m.castShadow = false; m.position.copy(wp(V(1.2, -.014, 0))); }
  if (W.id === 'stone_office') { const rc = new THREE.Raycaster(), L = []; ctx.scene.traverseVisible(m => { if (m.isMesh && !m.isInstancedMesh && !/^figure|^(tea|chest|counter|kitchen|tin|silk)/.test(m.name) && !m.material?.transparent) L.push(m); });      // and between the stones of the back wall: long black lines ran across the picture (not the side wall: it has the window)
    for (const [y, z] of [[2.05, -.9]]) { rc.set(wp(V(.4, y, z)), W.dir(1, 0, 0)); const h = rc.intersectObjects(L, false)[0]; if (!h?.face || h.distance > 6) continue; const N3 = h.face.normal.clone().transformDirection(h.object.matrixWorld); N3.y = 0; if (N3.length() < .6) continue; N3.normalize();
      const m = add(ctx.scene, 'wall joints', new THREE.PlaneGeometry(7, 5), mat('#8d7a5c', { roughness: 1, side: THREE.DoubleSide })); m.castShadow = false; m.position.copy(h.point).addScaledVector(N3, -.03); m.lookAt(m.position.clone().add(N3)); }
    // the side wall has a window: mortar only behind the cells where there is wall
    rc.set(wp(V(.4, 2.05, 2.1)), W.dir(1, 0, 0)); const h = rc.intersectObjects(L, false)[0]; if (h?.face) { const N3 = h.face.normal.clone().transformDirection(h.object.matrixWorld).setY(0).normalize(), T3 = V(N3.z, 0, -N3.x), M = new THREE.Object3D(), cells = [], q = .16;
      const wall = (a, y) => { rc.set(h.point.clone().addScaledVector(T3, a).setY(y).addScaledVector(N3, .45), N3.clone().negate()); const g = rc.intersectObjects(L, false)[0]; return g ? g.distance - .45 : 9; };
      for (let a = -2.4; a <= 2.4; a += q) for (let y = W.level + .1; y < W.level + 3.2; y += q) { let on = 0; for (const [da, dy] of [[0, 0], [-.06, -.06], [.06, -.06], [-.06, .06], [.06, .06]]) if (Math.abs(wall(a + da, y + dy)) < .09) on++; if (on >= 3) cells.push([a, y]); }
      const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(q * 1.02, q * 1.02), mat('#8d7a5c', { roughness: 1, side: THREE.DoubleSide }), Math.max(1, cells.length)); m.name = 'wall joints'; m.count = cells.length; cells.forEach(([a, y], i) => { M.position.copy(h.point).addScaledVector(T3, a).setY(y).addScaledVector(N3, -.035); M.lookAt(M.position.clone().add(N3)); M.updateMatrix(); m.setMatrixAt(i, M.matrix); }); m.frustumCulled = false; ctx.scene.add(m); } }      // mortar between the slabs: near the camera the joints were black slits
  const T1 = 2.35, T2 = 4.0, fist = p => ({ grip: p, kind: 'fist', palmB: [0, -1, 0], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }), side = (p, d = 1) => ({ ...fist(p), dirB: null, dir: W.dir(.12, 0, d) }), open = p => ({ ...fist(p), kind: 'open', palmB: [0, -1, .3] }), carry = (k, d = 1) => ({ ...A.hold({ side: k, at: [.38, .12, -.24] }).hands[k].mix[1], dirB: null, dir: W.dir(.12, 0, d) });      // the fist lies across the picture (d = toward the next person): seen from its side, not from its front as a dark knob
  const yAt = yawTo(V(), W.dir(-1, 0, .25)), yCt = yawTo(V(), W.dir(-1, 0, -.35)), yAB = yawTo(A0, B0), yBA = turn(yawTo(B0, A0), yAt, 0.4), yBC = yawTo(V(), W.dir(e.x - .55, 0, e.z)), yCB = turn(yawTo(C0, B0), yCt, 0.35), yCP = yawTo(C0, wp(pP)), cam = W.at(-4.5, 1.5, 0);
  const sA = ST.camSide(A0, yAB, cam), sB = ST.camSide(B0, yBA, cam), sC = ST.camSide(C0, yCB, cam), READY = k => ({ ...A.hold({ side: k, at: [.2, .24, -.22] }).hands[k].mix[1], kind: 'open', palmB: [0, -.3, -1] });
  bag.scale.setScalar(1.6); const LO = .072, up = V(0, LO, 0), inTin = wp(V(pT.x, hT + .43, pT.z)), overTin = wp(V(pT.x, hT + .66, pT.z)), overPot = wp(V(pP.x, hP + .62, pP.z)), inPot = wp(V(pP.x, hP + .47, pP.z));
  // the giver's and the taker's hands of one pass, times from the moment it changes hands (the numbers of lib/handover.js, along this chain)
  const give = (q, m, from, early = 0) => { const cl = open(m.clone().add(early ? D(0, .2, -.05) : D(0, .07, -.2))), off = open(m.clone().add(D(-.02, .14, -.36)));
    return q < -.1 ? mix(from, fist(m), ss(seg(q, -.45 - early, -.1 - early))) : q < .02 ? fist(m) : q < .16 ? mix(fist(m), cl, ss(seg(q, .02, .16))) : q < .44 ? mix(cl, off, ss(seg(q, .16, .44))) : mix(off, HIP, ss(seg(q, .44, .85))); };
  const at2 = m => m.clone().add(D(0, -.026, .05)), take = (q, m, k, to, rest = HIP, low = 0) => { const p = low ? m.clone().add(low === 2 ? D(0, -LO, .03) : D(0, 0, .03)) : at2(m), op = open(p.clone().add(low === 2 ? D(0, -.01, .15) : low ? D(0, .16, 0) : D(0, .14, .07))), hi = open(p.clone().add(low === 2 ? D(0, -.02, .27) : low ? D(0, .2, .28) : D(0, .17, .17)));      // low 1 = straight down onto the top of the tag; 2 = from the side onto its lower end: the two gloves never cover each other
    return q < -.75 ? mix(rest, READY(k), ss(seg(q, -1.4, -.95))) : q < -.4 ? mix(READY(k), hi, ss(seg(q, -.75, -.45))) : low && q < 0 ? (q < -.22 ? mix(hi, op, ss(seg(q, -.36, -.23))) : mix(op, fist(p), ss(seg(q, -.22, -.1)))) : q < -.14 ? mix(hi, op, ss(seg(q, -.36, -.18))) : q < 0 ? mix(op, fist(p), ss(seg(q, -.13, -.01))) : q < .24 ? fist(p) : mix(fist(p), to, ss(seg(q, .24, .62))); };
  const EA = expr([[0, 'smile'], [2.8, 'proud'], [4.2, 'calm'], [5.1, 'surprise']], 1), EB = expr([[0, 'calm'], [2.4, 'smile'], [4.3, 'calm'], [5.2, 'surprise']], 2), EC = expr([[0, 'calm'], [3.2, 'smile'], [4.6, 'think'], [5.3, 'grin']], 3);
  const palm = (p, s) => p.J['pa' + s].clone().addScaledVector(p.J['hn' + s], .015), st = (p, q, y, t, s) => ({ ...style(P, R6.stand(p.G, q.toArray(), y, t, { seed: s }), t, s - 1), hands: { L: HIP, R: HIP } }); let at = inTin;
  // where a fist really closes depends on how the person stands: the difference is measured once per pass and taken off the target, so both gloves sit on the tag itself
  const off = (p, q, yaw, k, m) => { const S = st(p, q, yaw, 0, 1); S.hands[k] = fist(m); const J = R6.solve(p.G, S), d = m.clone().sub(J['pa' + k].clone().addScaledVector(J['hn' + k], .015)); return d.length() > .14 ? d.setLength(.14) : d; };
  const low1 = m1.clone().sub(up), low2 = m2.clone().sub(up), kA = off(a, A0, yAB, sA, m1), kB1 = off(b, B0, yBA, sB, low1), kB2 = off(b, B0, yBC, sB, low2), kC = off(c, C0, yCB, sC, m2);
  return {
    beats: [0, .5, 1.0, 2.0, T1, T2, 4.75, 6], centre: [1.2, 0], wide: 1.32, follow: u => { const k = (...K) => { let i = 0; while (i < K.length - 2 && K[i + 1][0] <= u) i++; return lerp(K[i][1], K[i + 1][1], ss(seg(u, K[i][0], K[i + 1][0]))); };      // the room, then in on the first pair of hands, along with the bag to the second pair, and down to the pot
      return { x: k([.5, 0], [1.7, .5], [6, .4]), y: k([.5, -.72], [1.7, -.3], [4.3, -.28], [5.2, -.36]), z: k([.5, .3], [1.7, -.24], [2.6, -.24], [3.7, .42], [4.4, .42], [5.2, .5]), zoom: k([.5, 1], [1.7, 1.5], [4.3, 1.45], [5.2, 1.35]) }; }, holds: u => u < T1 ? 0 : u < T2 ? 1 : 2,
    update(u, t) {
      const SA = st(a, A0, turn(yAt, yAB, ss(seg(u, 1.05, 1.8))), t, 1), SB = st(b, B0, u < 1.9 ? turn(yAt, yBA, ss(seg(u, .95, 1.6))) : turn(yBA, yBC, ss(seg(u, 2.75, 3.45))), t, 2), SC = st(c, C0, u < 3.6 ? turn(yCt, yCB, ss(seg(u, 2.55, 3.2))) : turn(yCB, yCP, ss(seg(u, 4.25, 4.7))), t, 3);
      SA.hands[sA] = u < .95 ? mix(side(inTin), side(overTin), ss(seg(u, .1, .95))) : u < 1.85 ? mix(side(overTin), carry(sA), ss(seg(u, .95, 1.6))) : give(u - T1, m1.clone().add(kA), carry(sA));
      SB.hands[sB] = u < 3.35 ? take(u - T1, m1.clone().add(kB1), sB, carry(sB), HIP, 2) : give(u - T2, low2.clone().add(kB2), carry(sB), .2);
      const dip = .035 * Math.sin(TAU * (u - 5.25) / .75) * seg(u, 5.25, 5.45);       // up and down in the hot water, never quite out of it
      SC.hands[sC === 'L' ? 'R' : 'L'] = A.REST; SC.hands[sC] = u < T2 + .24 ? take(u - T2, m2.clone().add(kC), sC, carry(sC, -1), A.REST, 1) : u < 4.8 ? mix(fist(m2.clone().add(kC).add(D(0, 0, .03))), side(overPot, -1), ss(seg(u, 4.24, 4.8))) : side(overPot.clone().lerp(inPot, ss(seg(u, 4.85, 5.25))).add(V(0, dip, 0)), -1);
      for (const [p, S, E] of [[a, SA, EA], [b, SB, EB], [c, SC, EC]]) { S.lookAt = u < .9 ? overTin : p === a ? (u < T2 ? b : c).J.Hc : u < T1 ? m1 : u < T2 ? m2 : inPot; p.draw(talk(S, E(u)), { t }); }
      const hand = [[a, sA], [b, sB], [c, sC]], tagAt = i => palm(...hand[i]).add(V(0, i === 1 ? LO : 0, 0)), w = (i, T) => tagAt(i).lerp(tagAt(i + 1), ss(seg(u, T - .08, T + .02))); at = u < T1 + .02 ? w(0, T1) : u < T2 + .02 ? w(1, T2) : palm(...hand[2]);
      bag.position.copy(at); bag.rotation.set(0, -W.yaw, 0); bag.updateMatrixWorld(true);
    },
    subjects: u => [sub(a, A0, u < T1), sub(b, B0, u >= T1 && u < T2), sub(c, C0, u >= T2)], focus: () => at, staging: () => ({}),
    contacts: u => { const h = u < T1 - .08 ? [a, sA] : u > T1 + .02 && u < T2 - .08 ? [b, sB] : u > T2 + .02 ? [c, sC] : null; return h ? [{ name: `${h[0].def.name} ${h[1]} ↔ silk bag`, a: h[0].J['pa' + h[1]], b: h[0] === b ? bag.position.clone().sub(up) : bag.position, max: .02 }] : []; },
  };
}

// ═══ finds_first: an animal finds the thing on the ground first, its owner comes after ═══
function dogModel() {       // a small black and white mongrel; +x = forward, origin on the ground under the middle of the body
  const g = group('dog'), wh = mat('#f4f0e6', { roughness: .9 }), bk = mat('#26222a', { roughness: .85 }), nose = mat('#141216', { roughness: .3 }), red = mat('#b3271f', { roughness: .5 }), eye = mat('#0f0e12', { roughness: .2 });
  const ball = (p, m, r, x, y, z, s = [1, 1, 1]) => { const q = add(p, 'dog', new THREE.SphereGeometry(r, 24, 18), m, x, y, z); q.scale.set(...s); return q; };
  const body = group('dog'); g.add(body); ball(body, wh, .12, .1, 0, 0, [1.15, 1.05, .92]); ball(body, wh, .112, 0, .003, 0, [1.35, .92, .9]); ball(body, bk, .117, -.1, .008, 0, [1.12, .98, .93]); ball(body, bk, .1, .02, .035, 0, [1.1, .78, .98]);
  const neck = group('dog'); neck.position.set(.17, .05, 0); body.add(neck); add(neck, 'dog', cyl(.058, .078, .16, 20), wh, .045, .05).rotation.z = -.75; add(neck, 'dog', new THREE.TorusGeometry(.066, .011, 10, 26).rotateX(Math.PI / 2), red, .05, .055).rotation.z = -.75;
  const head = group('dog'); head.position.set(.1, .115, 0); neck.add(head); ball(head, wh, .083, 0, 0, 0, [1.05, .95, .95]); for (const s of [-1, 1]) ball(head, bk, .08, -.012, .014, .03 * s, [1, .92, .72]); ball(head, wh, .036, .055, .035, 0, [1.1, 1.3, .5]);
  ball(head, wh, .046, .09, -.024, 0, [1.35, .8, .85]); ball(head, nose, .019, .15, -.008, 0, [1, .85, 1.1]);
  for (const s of [-1, 1]) { ball(head, wh, .02, .058, .024, .04 * s); ball(head, eye, .013, .07, .024, .045 * s); ball(head, bk, .036, -.03, .035, .074 * s, [.75, 1.5, .4]).rotation.x = .35 * s; }
  const tail = group('dog'); tail.position.set(-.215, .055, 0); body.add(tail); add(tail, 'dog', cyl(.012, .024, .17, 12), bk, -.045, .07).rotation.z = .55; ball(tail, wh, .017, -.092, .147, 0);
  const legs = [[.12, 1, 0], [.12, -1, .5], [-.14, 1, .5], [-.14, -1, 0]].map(([x, s, ph]) => ({ x, s, ph, up: add(g, 'dog', cyl(.032, .025, 1, 14), x > 0 ? wh : bk), lo: add(g, 'dog', cyl(.022, .019, 1, 14), wh), paw: ball(g, wh, .029, 0, 0, 0, [1.25, .7, .95]) }));
  const bone = (q, p0, p1) => { const d = p1.clone().sub(p0); q.position.copy(p0).lerp(p1, .5); q.scale.set(1, d.length(), 1); q.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); };
  // s = metres walked (a paw on the ground stays where it stands), sniff 0-1 = nose down, wag = the tail's angle, look = the head turned to the side
  const set = (s, sniff, wag, look = 0) => { const PACE = .3, st = .6, half = .125, u = s / PACE; body.position.set(0, .255 - .012 * sniff + .006 * Math.cos(TAU * 2 * u), 0); body.rotation.z = -.1 * sniff; neck.rotation.z = -1.02 * sniff; head.rotation.set(0, look, .1 * sniff); tail.rotation.x = wag;
    for (const l of legs) { const q = u + l.ph, f = q - Math.floor(q), w = clamp((f - st) / (1 - st)), fx = (f < st ? st / 2 - f : lerp(-st / 2, st / 2, ss(w))) * PACE, hip = V(l.x, .225 - (l.x > 0 ? .035 : 0) * sniff, .062 * l.s), paw = V(l.x + fx + .01 + (l.x > 0 ? .085 * sniff : 0), .02 + .045 * Math.sin(Math.PI * w), .062 * l.s);
      const d = paw.clone().sub(hip), k = clamp(d.length() / (2 * half), 0, .999), knee = hip.clone().lerp(paw, .5).addScaledVector(V(d.y, -d.x, 0).normalize(), (l.x > 0 ? 1 : -1) * half * Math.sqrt(1 - k * k)); bone(l.up, hip, knee); bone(l.lo, knee, paw.clone().setY(paw.y + .008)); l.paw.position.copy(paw).add(V(.012, 0, 0)); } };
  return { g, set };
}
function parcel() {
  const g = group('parcel'), c = document.createElement('canvas'); c.width = 512; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#eceae0'; x.fillRect(0, 0, 512, 1024);      // newsprint, printed along the parcel: a title, a rule, thin lines in columns, one grey picture
  x.save(); x.translate(0, 1024); x.rotate(-Math.PI / 2); x.fillStyle = '#26262a'; x.font = '900 150px Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('DAILY NEWS', 512, 100, 960); x.fillRect(24, 186, 976, 8); x.fillStyle = '#8b8a86'; for (let col = 0; col < 5; col++) for (let r = 0; r < 14; r++) if (!(col === 2 && r < 9)) x.fillRect(26 + col * 198, 216 + r * 21, 150 + 26 * Math.sin(r * 7.1 + col * 3), 7); x.fillStyle = '#a9a7a0'; x.fillRect(422, 214, 176, 180); x.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const twine = mat('#5a4024', { roughness: 1 }), geo = new THREE.BoxGeometry(.25, .4, .2, 8, 12, 6), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 1 + .05 * Math.sin(p.getY(i) * 31 + p.getX(i) * 40); p.setX(i, p.getX(i) * f); p.setZ(i, p.getZ(i) * f); } geo.computeVertexNormals();
  const b = group('parcel'); add(b, 'parcel', geo, mat('#ffffff', { map: t, roughness: .95 })); for (const y of [-.09, .09]) add(b, 'parcel', box(.274, .0105, .22), twine, 0, y); add(b, 'parcel', box(.0105, .42, .22), twine);      // string round it, crossed
  b.rotation.set(Math.PI / 2, 0, .12); b.position.y = .112; g.add(b); for (const s of [-1, 1]) add(g, 'parcel', new THREE.TorusGeometry(.03, .0055, 8, 20).rotateX(Math.PI / 2).scale(1.3, 1, .8), twine, s * .03, .23); return g;
}
// a front lawn from local x = x0 toward the camera and under it: mown in stripes, a stone kerb, a flower border, tufts and daisies; nothing on it is higher than .3 m
function lawn(W, x0) {
  const g = group('lawn'), c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), rnd = i => { const q = Math.sin(i * 127.1) * 43758.5453; return q - Math.floor(q); };
  for (const [k, col] of [[0, '#8cae45'], [1, '#7a9c3a']]) { x.fillStyle = col; x.fillRect(0, k * 256, 512, 256); } for (let i = 0; i < 2600; i++) { x.strokeStyle = rnd(i) > .5 ? 'rgba(190,214,110,.35)' : 'rgba(60,92,28,.3)'; x.lineWidth = 1.5; const px = rnd(i + .3) * 512, py = rnd(i + .6) * 512; x.beginPath(); x.moveTo(px, py); x.lineTo(px + 6 * (rnd(i + .8) - .5), py - 9); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(16, 7); t.anisotropy = 8; const L = 18; add(g, 'lawn', box(L, .05, 12), mat('#ffffff', { map: t, roughness: .97 }), x0 - L / 2, .005);
  add(g, 'kerb', box(.12, .1, 12), mat('#d9ccb4', { roughness: .9 }), x0 + .02, .03);
  const M = new THREE.Object3D(), many = (name, geo, m, n, f) => { const q = new THREE.InstancedMesh(geo, m, n), col = new THREE.Color(); q.name = name; q.castShadow = q.receiveShadow = true; for (let i = 0; i < n; i++) { const h = f(i, M); M.updateMatrix(); q.setMatrixAt(i, M.matrix); if (h) q.setColorAt(i, col.set(h)); } q.frustumCulled = false; g.add(q); };
  const SS = [...Array(20).keys()].map(i => [x0 - .95 - i * .6, -.25 + .55 * Math.sin(i * .42)]);      // the stepping stones; nothing grows through one
  const free = ([a, b], r) => { for (let n = 0; n < 6; n++) for (const [u, v] of SS) { const d = Math.hypot(a - u, b - v) || .001; if (d < r) b = v + (b < v ? -1 : 1) * Math.sqrt(Math.max(0, r * r - (a - u) ** 2)) * 1.001; } return [a, b]; };
  // where: 0-219 the border along the kerb (three rows), then clumps over the lawn
  const at = i => i < 220 ? [x0 - .2 - .15 * (i % 3) - .05 * rnd(i), -5.4 + 10.8 * ((i + .5 * rnd(i + 9)) / 220)] : (k => { const [a, b] = free([x0 - 1.1 - 8.5 * rnd(k * 3.1), -4.2 + 8.4 * rnd(k * 5.3 + 1)], .54); return [a + .28 * (rnd(i * 1.7) - .5), b + .28 * (rnd(i * 2.3) - .5)]; })(Math.floor(i / 6)), N = 760, hi = i => (i < 220 ? .15 : .1) + .06 * rnd(i + 5), pal = ['#e2403f', '#f4c63a', '#f7f1e4', '#e86fa0'];
  many('flowers', new THREE.CylinderGeometry(.006, .008, 1, 6), mat('#4d7a2c', { roughness: .9 }), N, (i, o) => { const [a, b] = at(i), h = hi(i); o.position.set(a, .03 + h / 2, b); o.rotation.set(0, 0, 0); o.scale.set(1, h, 1); });
  many('flowers', new THREE.SphereGeometry(.034, 12, 9).scale(1, .8, 1), mat('#ffffff', { roughness: .8 }), N, (i, o) => { const [a, b] = at(i), h = hi(i), k = .8 + .5 * rnd(i + 3); o.position.set(a, .04 + h, b); o.rotation.set(.3 * (rnd(i) - .5), 0, .3 * (rnd(i + 1) - .5)); o.scale.set(k, k, k); return pal[(i < 220 ? Math.floor(i / 9) : Math.floor(i / 6)) % 4]; });
  many('leaves', new THREE.ConeGeometry(.02, .14, 5), mat('#5f8f35', { roughness: .95 }), 1100, (i, o) => { const [a, b] = at(i % N), k = .7 + .6 * rnd(i + 2); o.position.set(a + .09 * (rnd(i + 7) - .5), .03 + .06 * k, b + .09 * (rnd(i + 8) - .5)); o.rotation.set(.7 * (rnd(i + 4) - .5), 0, .7 * (rnd(i + 6) - .5)); o.scale.set(k, k, k); });
  many('daisies', new THREE.SphereGeometry(.02, 8, 6).scale(1, .45, 1), mat('#fffaf0', { roughness: .8 }), 520, (i, o) => { const [a, b] = free([x0 - .5 - 11 * rnd(i * 1.9 + .2), -4.6 + 9.2 * rnd(i * 3.7 + .4)], .33); o.position.set(a, .042, b); o.rotation.set(0, 0, 0); o.scale.setScalar(.8 + .6 * rnd(i)); });
  const st = [mat('#d8cbb0', { roughness: .92 }), mat('#c7b797', { roughness: .92 })];      // round stepping stones that wind toward the pavement
  for (let i = 0; i < 20; i++) { const q = add(g, 'stepping stone', cyl(.24 + .04 * rnd(i), .25 + .04 * rnd(i), .03, 22), st[i % 2], SS[i][0], .035, SS[i][1]); q.rotation.y = rnd(i) * 6; q.scale.z = .82 + .2 * rnd(i + 2); }
  g.position.copy(W.at(0, 0, 0)); g.rotation.y = -W.yaw; return g;
}
async function findsFirst(ctx, W, P, sc) {
  const a = await person(ctx, sc.cast[0], sc.names?.[0]), G = a.G, D = dogModel(), Q = parcel(), F = await import('../kit/foliage.js'), pq = V(1.32, 0, .78), w1 = W.at(2.1, 0, -2.4), w2 = W.at(2.1, 0, 2.4);
  await F.build(ctx, { hedges: [{ a: [w1.x, w1.z], b: [w2.x, w2.z], h: 1.02, w: .5, y: w1.y }] }); ctx.scene.add(lawn(W, -.75));      // a front lawn with flowers on the near side, so the paving is not half of the picture
  Q.position.copy(W.at(pq.x, 0, pq.z)); Q.rotation.y = -W.yaw + .5; ctx.scene.add(Q, D.g, new THREE.HemisphereLight('#fff6e4', '#d8b890', .4)); ctx.scene.updateMatrixWorld(true); const it = W.at(pq.x, .1, pq.z);
  // the dog trots in and stops with its nose at the parcel; the man looks the other way, then comes after
  const T0 = 2.75, T1 = 4.2, TM = (T0 + T1) / 2, dogAt = u => { const k = ss(seg(u, 0, 1.35)), m = ss(seg(u, T0 + .1, T1 - .2)); return V(lerp(lerp(1.12, 1.24, k), 1.3, m) + .38 * Math.sin(Math.PI * m), 0, lerp(lerp(-.42, .1, k), 1.32, m)); }, aim0 = yawTo(dogAt(1.6), pq), aim = yawTo(dogAt(9), pq), dogYaw = u => { const p = dogAt(u - .04), q = dogAt(u + .04), go = p.distanceTo(q) > .012; return u < T0 ? lerp(Math.PI / 2, aim0, ss(seg(u, .6, 1.35))) : turn(go ? yawTo(p, q) : u < TM ? aim0 : aim, u < TM ? aim0 : aim, u < TM ? 1 - ss(seg(u, T0 + .1, T0 + .5)) : ss(seg(u, T1 - .6, T1 - .2))); }, from = V(1.34, 0, -.92), len = 1.02, path = s => W.at(from.x, 0, from.z + s).toArray();
  const along = yawTo(V(), W.dir(0, 0, 1)), away = yawTo(V(), W.dir(-.42, 0, -.91)), front = yawTo(V(), W.dir(-.5, 0, .87)), E = expr([[0, 'calm'], [2.5, 'think'], [3.5, 'surprise'], [4.6, 'scared'], [5.7, 'worry']], 1); let cur = null, dp = null;
  return {
    beats: BEATS, centre: [1.2, -.03], wide: 1.33, follow: u => ({ y: lerp(-.5, -.3, ss(seg(u, .5, 2))), z: lerp(-.1, .6, ss(seg(u, 1.9, 4.2))) }), holds: () => 0,     // low enough that dog and parcel stay above the captions, wide enough for the man and the parcel together
    update(u, t) {
      const s = len * ss(seg(u, T0, T1)), here = path(s), yaw = turn(turn(away, along, ss(seg(u, T0 - .55, T0 + .05))), front, ss(seg(u, T1 - .15, T1 + .4))), k = ss(seg(u, T0 - .1, T0 + .35)) * (1 - ss(seg(u, T1 - .4, T1 + .05)));
      const S = { ...style(P, R6.stand(G, here, yaw, t, { seed: 1, crouch: .994 }), t), hands: { L: HIP, R: HIP } }; cur = S; if (k > 0) { const Z = R6.walk(G, path, s, { stride: len / 1.5, lean: .1, amp: 1.2 }); cur = { ...R6.mixS(S, Z, k), yaw, pos: here, feet: Z.feet, hands: { L: mix(HIP, Z.hands.L, k), R: mix(HIP, Z.hands.R, k) } }; }
      const bend = ss(seg(u, 4.4, 5.05)) * (1 - .22 * ss(seg(u, 5.4, 5.8))), g = ss(seg(u, 4.65, 5.15)); cur.lean = (cur.lean || 0) + 1.02 * bend; cur.crouch = (cur.crouch ?? .972) - .17 * bend; if (g > 0) { const f = ST.camSide(W.at(from.x, 0, from.z + len), front, W.at(-4, 1.5, 0)), o = f === 'L' ? 'R' : 'L', sh = R6.solve(G, cur)['sh' + f], to = sh.clone().add(it.clone().sub(sh).setLength(.55)); cur.hands = { [o]: mix(HIP, LAP, g), [f]: mix(HIP, { grip: to, kind: 'open', palmB: [0, -1, 0], poleB: [-.3, .8, -.7] }, g) }; }      // one hand down to it, one at his chest
      const p = dogAt(u), sn = ss(seg(u, 1.1, 1.6)) * (1 - .75 * ss(seg(u, 5.1, 5.5))); dp = W.at(p.x, .3, p.z); cur.lookAt = u < T0 - .5 ? W.at(from.x - .9, 1.45, from.z - 1.6) : u < T1 - .6 ? dp : it; a.draw(talk(cur, E(u)), { t });
      D.g.position.copy(W.at(p.x, 0, p.z)); D.g.rotation.y = -W.yaw - dogYaw(u); D.set(p.z + .42 + .5 * ss(seg(u, T0 + .1, T1 - .2)), clamp(sn * (1 + .06 * Math.sin(u * 13))), .55 * Math.sin(t * (u > 1.3 ? 17 : 9)), -.75 * ss(seg(u, 5.15, 5.5))); D.g.updateMatrixWorld(true);
    },
    subjects: u => [sub(a, cur.pos, u > 3.1), { name: 'dog', head: D.g.localToWorld(V(.3, lerp(.42, .2, ss(seg(u, 1.1, 1.6))), 0)).toArray(), feet: D.g.position.toArray(), key: u <= 3.1, r: .09 }], contacts: () => [],
    focus: u => u < T1 ? dp.clone().lerp(it, ss(seg(u, 1.2, 1.7)) * .5) : a.J.Hc.clone().lerp(it, .3), staging: () => ({ free: [{ match: 'dog', t0: 0, t1: 99, why: 'a dog walks, sniffs and wags by itself' }] }),
  };
}

export const STAGINGS = { climb, alone, file, chain, finds_first: findsFirst };
export async function stage(ctx, W, P, sc) {
  const id = P.staging.id, f = STAGINGS[id], n = (sc.cast || []).length; if (!f) throw new Error(`stagings: no staging ${id}; one of handover, ${Object.keys(STAGINGS).join(', ')}`);
  if (n !== P.staging.p.people) throw new Error(`stagings: ${id} needs ${P.staging.p.people} people, the scene has ${n}`);
  INDOOR = W.maxH < 99; return f(ctx, W, P, sc);
}
