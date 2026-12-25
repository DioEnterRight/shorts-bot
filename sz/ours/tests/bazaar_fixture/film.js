// film.js: BAZAAR FIXTURE (Cons & Coins tests, not a Short): the four bazaar people of cast/cast_in.js alive in the pack's own places and light. Everything is a pure function of the frame.
//   (default)          9.6 s on an evening street (sets/town.js, state sky_city_evening): the young hustler tries an idea on the barber uncle, one pose per line; the barber listens and reacts
//   ?v=street          one still: all four with their own hand prop, the same street at night (sky_city_night)
//   ?v=shop            one still: the same four in a warm shop corner of pack parts (sky_city_evening, its indoor state)
//   ?place=bazaar  the film, or ?v=street, in our own bazaar (sets/bazaar.js) instead of the pack's town; ?sky=day. ?v=street there: the halwai behind his cart, a customer in front of it, two neighbours beside it
//   ?v=faces&who=<id>  t = 0..5: the six own expressions of one person (def.EX: raise, sulk, proud, idea and two of his own)
// No lettering, no sound. Run: copy this folder into episodes/ex-bazaar after add-ours.mjs, then tools/render.mjs --stills.
import * as THREE from 'three';
import * as L from './core/layout.js';
import { place, seg, ss, spline } from './core/cam.js';
import * as R6 from './cast/figure.js';
import { CAST_IN, CAST_OPEN, exOf } from './cast/cast_in.js';
import * as M from './kit/mat.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, ALL = { ...CAST_IN, ...CAST_OPEN }, lerp = THREE.MathUtils.lerp;
const FOUR = [['barber', 'barber_scissors', PI / 2, PI / 2], ['halwai', 'samosa_tongs', PI / 2], ['jugaadu', 'note_fold', PI / 2], ['sabzi_didi', 'shop_slate', PI / 2]];
export const OWN = { barber: ['raise', 'sulk', 'proud', 'idea', 'order', 'inspect'], halwai: ['raise', 'sulk', 'proud', 'idea', 'shout', 'sniff'], jugaadu: ['raise', 'sulk', 'proud', 'idea', 'pitch', 'caught'], sabzi_didi: ['raise', 'sulk', 'proud', 'idea', 'call', 'haggle'] };
// how each expression sits in the body: [head tilt, head pitch, lean, hands]
const BODY = { raise: [.1, .02, .02], sulk: [-.08, -.12, .05, 'fold'], proud: [0, .16, -.09, 'hips'], idea: [.05, .14, -.02, 'finger'], order: [0, .02, .08, 'point'], inspect: [-.12, -.1, .1, 'chin'], shout: [.06, .1, .06, 'cup'], sniff: [-.05, .18, .06], pitch: [.08, .04, .1, 'offer'], caught: [-.06, .04, -.08, 'up'], call: [-.06, .1, .05, 'cup'], haggle: [.1, 0, .04, 'hips'] };
const REST = { a: [.06, .3, -.93] }, HIP = { chest: [-.02, .24, -.44], kind: 'fist', palmB: [-.3, -1, 0], poleB: [-.35, 1, .1] };
const HANDS = {
  rest: { L: REST, R: REST }, hips: { L: HIP, R: HIP },
  fold: { L: { chest: [.2, -.07, -.33], kind: 'fist', palmB: [-1, 0, 0], poleB: [.1, .9, -.7] }, R: { chest: [.23, -.07, -.27], kind: 'fist', palmB: [-1, 0, 0], poleB: [.1, .9, -.7] } },
  finger: { R: { head: [.55, 1.95, .75], kind: 'point', dirB: [0, .05, 1], palmB: [-.9, -.4, 0], poleB: [-.2, .9, -.7] }, L: HIP },
  point: { R: { chest: [.44, .3, -.1], kind: 'point', dirB: [1, .1, 0], palmB: [0, -.4, -1], poleB: [-.3, .8, -.6] }, L: HIP },
  chin: { R: { head: [.9, .62, -.95], kind: 'fist', palmB: [-1, 0, .2], dirB: [.1, -.4, .9], poleB: [.1, .8, -.7] }, L: HIP },
  cup: { R: { head: [.8, .95, -.5], kind: 'open', palmB: [0, -1, 0], dirB: [.55, .1, .8], poleB: [-.1, 1, -.4] }, L: HIP },
  offer: { L: { chest: [.36, .24, -.24], kind: 'open', palmB: [.2, 0, 1], dirB: [.9, .4, .1], poleB: [-.3, .8, -.7] }, R: { chest: [.36, .24, -.24], kind: 'open', palmB: [.2, 0, 1], dirB: [.9, .4, .1], poleB: [-.3, .8, -.7] } },
  up: { L: { chest: [.26, .36, -.02], kind: 'open', palmB: [1, 0, 0], dirB: [.1, .2, 1], poleB: [-.2, .9, -.7] }, R: { chest: [.26, .36, -.02], kind: 'open', palmB: [1, 0, 0], dirB: [.1, .2, 1], poleB: [-.2, .9, -.7] } },
};

// ── the pack's town street, evening or night: its houses, its street, warm windows and a string of bulbs of our own ──
async function street(ctx, night) {
  const sky = await (await import('./world/skies.js')).build(ctx, { preset: night ? 'city_night' : 'city_evening' }), st = night ? 'sky_city_night' : 'sky_city_evening';
  ctx.setState(st, false, true); sky.bake(night ? 'city_night' : 'city_evening'); ctx.setState(st, false, true);
  ctx.scene.add(new THREE.HemisphereLight(0xb9b4ff, 0x8a5a50, night ? .3 : .5));
  await (await import('./sets/town.js')).build(ctx, { outer: false }); (await import('./sets/town_demo.js')).streets(ctx);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(46, 2.1).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ color: '#4a4650', roughness: .92 })); road.position.set(46, .009, -4.5); road.receiveShadow = true; ctx.scene.add(road);   // no cycle lane here
  // the shop behind them is open: a warm glow in its windows, brighter toward the counter (the ink line of a dark head reads against it)
  { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, '#e79a4c'); g.addColorStop(.55, '#c8743a'); g.addColorStop(1, '#7a3f34'); x.fillStyle = g; x.fillRect(0, 0, 64, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.Mesh(new THREE.PlaneGeometry(9, 1.7), new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(night ? .5 : .42, night ? .5 : .42, night ? .5 : .42) })); m.position.set(46, 1.5, -8.36); for (let i = 0; i <= 6; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.75, .07), M.matte('#2a2440')); b.position.set(42.1 + i * 1.3, 1.5, -8.33); ctx.scene.add(b); }; m.name = 'shop glow'; ctx.scene.add(m); }
  // light from the shops: a warm lamp over the pavement and a string of bulbs from house to house
  const glow = M.lampGlow(.55), wire = M.matte('#241c2a'), P = [], cat = u => { const s = u * 4, i = Math.min(3, Math.floor(s)), f = s - i; return V(39.5 + 3.6 * s, 3.05 - .42 * 4 * f * (1 - f), -7.05 + .25 * Math.sin(i * 2.1 + f * 2)); };
  for (let i = 0; i <= 96; i++) P.push(cat(i / 96)); const line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 200, .009, 6), wire); ctx.scene.add(line);
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 14, 10), glow, 32), m4 = new THREE.Matrix4(); for (let i = 0; i < 32; i++) bulbs.setMatrixAt(i, m4.makeTranslation(...cat((i + .5) / 32).add(V(0, -.06, 0)).toArray())); bulbs.name = 'bulbs'; ctx.scene.add(bulbs);
  for (const x of [43.4, 48.6]) { const p = new THREE.PointLight('#ffb466', night ? 7 : 6, 9, 1.8); p.position.set(x, 2.9, -6.2); ctx.scene.add(p); }
  { const p = new THREE.PointLight('#ffc98a', night ? 7 : 4, 8, 1.6); p.position.set(46, 2.3, -3.1); ctx.scene.add(p); }   // the lamp across the street: what they hold is lit from the front
  ctx.setShadow({ cx: 46, cz: -5, half: 12, dist: 90 }); return { x: 46, y: .122, z: -6.0, tint: night ? [1.0, .90, .86] : [1.08, .98, .93] };
}
// ── our own bazaar street, evening or day: the set's real lamps light the figures ──
async function bazaar(ctx, day) {
  const SK = await import('./world/skies.js'), name = day ? 'city_day' : 'city_evening', sky = await SK.build(ctx, { preset: name }), st = sky.stateOf(name); sky.bake(name); ctx.setState(st, false, true); sky.set(name); ctx.scene.add(new THREE.HemisphereLight(...(day ? ['#ffe9cc', '#b89a78', 1.5] : ['#a9b6ff', '#c9a08c', 1.3])));
  const B = await (await import('./sets/bazaar.js')).build(ctx); ctx.setShadow({ cx: 1, cz: -3, half: 13, dist: 90 });
  { const p = new THREE.PointLight('#ffca90', day ? 0 : 9, 9, 1.5); p.position.set(-1.6, 2.5, -.6); ctx.scene.add(p); }   // the lamp of the shop across the road
  return { B, tick: t => B.set({ t, lamps: day ? .35 : 1, windows: day ? 0 : 1 }), x: -1.7, y: 0, z: -2.7, tint: day ? [1, 1, 1] : [1.05, .97, .92] };
}
// ── a warm shop corner of pack parts (kit/mat.js) in the pack's evening light, its indoor state: ochre wall, green boards, shelves with jars and tins, two lamps ──
async function room(ctx) {
  const city = await (await import('./world/sky_city.js')).build(ctx, { preset: 'evening' }); city.bake('sky_city_evening'); city.bakeInterior && city.bakeInterior('evening'); ctx.setState('sky_city_evening', true, true); ctx.defaultDome && (ctx.defaultDome.visible = false);
  const add = (g, m, x, y, z) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; ctx.scene.add(o); return o; }, W = 7.4, Z = -1.5, wood = M.wood({ col: '#a8703e', boards: 4, tile: 1.2, worn: .3, seed: 4 }), green = M.wood({ col: '#8a6a44', boards: 6, tile: 1.1, painted: .85, paintCol: '#2f6b58', worn: .3, seed: 8 });
  add(M.G.boxUV(new THREE.BoxGeometry(W, .1, 9)), M.wood({ col: '#9a6238', boards: 6, tile: 1.6, worn: .35, seed: 2 }), 0, -.05, 2.6); add(new THREE.BoxGeometry(W, 4.6, .1), M.matte('#b98a56', .95), 0, 2.3, Z - .05); add(M.G.boxUV(new THREE.BoxGeometry(W, 1.05, .06)), green, 0, .525, Z + .03); add(new THREE.BoxGeometry(W, .07, .1), wood, 0, 1.08, Z + .05);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(.1, 4.6, 9), M.matte('#a97c4c', .95), s * W / 2, 2.3, 2.6).castShadow = false; add(new THREE.BoxGeometry(W, .1, 9), M.matte('#7a4c2c', .9), 0, 4.55, 2.6).castShadow = false; for (let i = -2; i <= 2; i++) add(M.G.boxUV(new THREE.BoxGeometry(.16, .22, 9)), wood, i * 1.5, 4.4, 2.6).castShadow = false;
  const cols = ['#c8553a', '#e0b04a', '#3f8f8a', '#efe0bd', '#8a4a7a', '#6f9a4a'], jar = M.G.lathe([[0, 0], [.085, 0], [.09, .02], [.09, .17], [.07, .2], [.07, .215], [0, .215]], 20), lid = new THREE.CylinderGeometry(.076, .076, .035, 20), tin = M.G.rbox(.17, .22, .14, .012);
  for (const [j, y] of [2.15, 2.72, 3.29].entries()) { add(M.G.boxUV(M.G.rbox(6.2, .05, .32, .01)), wood, 0, y, Z + .18); for (let i = 0; i < 22; i++) { const h = Math.sin(i * 12.9 + j * 78.2) * .5 + .5; if (h < .14) continue; const x = -2.95 + i * .28 + (h - .5) * .05, c = M.matte(cols[(i * 5 + j * 2) % 6], .5); if (h < .6) { add(jar, c, x, y + .026, Z + .19); add(lid, M.brass(.4), x, y + .255, Z + .19); } else add(tin, c, x, y + .136, Z + .19); } }
  for (const x of [-1.7, 1.7]) { add(new THREE.CylinderGeometry(.012, .012, .8, 8), M.iron(), x, 4.1, .5); add(M.G.lathe([[.03, .2], [.06, .19], [.24, .02], [.25, 0], [.235, 0], [.05, .17]], 32), M.matte('#2f6b58', .5), x, 3.55, .5); add(new THREE.SphereGeometry(.07, 18, 12), M.lampGlow(.5), x, 3.58, .5).castShadow = false; const p = new THREE.PointLight('#ffb66a', 7, 11, 1.7); p.position.set(x, 3.4, .5); ctx.scene.add(p); }
  ctx.scene.add(new THREE.HemisphereLight(0xffdcae, 0x9a5a34, .35)); ctx.setShadow({ cx: 0, cz: 0, half: 8, dist: 40 }); return { tint: [1, .95, .87] };
}
// soft contact shadow under a standing person
function contact(ctx, p, w) { const m = M.memo('contact', () => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 6, 64, 64, 62); g.addColorStop(0, 'rgba(16,8,20,.62)'); g.addColorStop(.5, 'rgba(16,8,20,.3)'); g.addColorStop(1, 'rgba(16,8,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    return ctx.keepAlpha(new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); }), o = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.6, .52).rotateX(-PI / 2), m); o.position.set(p[0], p[1] + .006, p[2] + .02); o.name = 'contact shadow'; o.renderOrder = 2; ctx.scene.add(o); }
const tinted = (p, tint) => { p.mesh.material.uniforms.tint.value.setRGB(...tint); return p; };

// ── stills: the four in one row, each with the thing that is his ──
async function four(ctx, shop) {
  let at, tint = [1, 1, 1], camAt;
  if (shop) { ctx.setRange(.1, 400); const S = await room(ctx); tint = S.tint; at = i => ({ p: V((i - 1.5) * 1.12 - .1, 0, 0), yaw: PI / 2 + (1.5 - i) * .07 }); camAt = () => [0, 1.5, 10.4, 0, 1.2, 0, 45]; }
  else if (ctx.Q.get('place') === 'bazaar') { ctx.setRange(.1, 900); const S = await bazaar(ctx, ctx.Q.get('sky') === 'day'), c = S.B.anchors.cart, P = { halwai: [c[0], .16, -3.95, PI / 2], jugaadu: [c[0] - 1.0, 0, -1.5, PI / 2 - .75], barber: [c[0] + 1.75, .16, -4.05, PI / 2 + .3], sabzi_didi: [c[0] - 1.95, .16, -4.1, PI / 2 - .25] };
    S.tick(2); tint = S.tint; at = i => { const q = P[FOUR[i][0]]; return { p: V(q[0], q[1], q[2]), yaw: q[3] }; }; camAt = () => [c[0] - .1, 1.8, 4.9, c[0] - .1, 1.45, -3, 54]; }
  else { ctx.setRange(.1, 900); const S = await street(ctx, true); tint = S.tint; at = i => ({ p: V(S.x + (i - 1.5) * 1.12 - .1, S.y, S.z), yaw: PI / 2 + (1.5 - i) * .07 }); camAt = () => [S.x, 1.5, S.z + 10.4, S.x, 1.18, S.z, 45]; }
  const men = [];
  for (const [i, [who, prop, turn, roll = 0]] of FOUR.entries()) { const def = ALL[who], fig = tinted(R6.make(ctx, def), tint), thing = (await import(`./props/${prop}.js`)).build(ctx), w = at(i); ctx.scene.add(thing.group); men.push({ def, fig, thing, turn, roll, ...w, i }); contact(ctx, w.p.toArray(), def.G.BW * def.bodyW); }
  const E = ['proud', 'smile', 'idea', 'raise'];
  return { dur: 1, camAt, cuts: [], noDof: [], update(ts, tc) { place(ctx, camAt(ts)); ctx.setFocus && ctx.setFocus(8, { max: 0 });
    for (const m of men) { const F = V(Math.cos(m.yaw), 0, Math.sin(m.yaw)), Lv = V(0, 1, 0).cross(F), G = m.fig.G, neck = R6.standY(G) * .972 + G.TL, sd = 'L', sg = sd === 'L' ? 1 : -1, q = m.p.clone().addScaledVector(Lv, sg * (m.def.G.BW * m.def.bodyW + .13)).addScaledVector(F, .2).add(V(0, neck - .36, 0));
      const ax = V(1, 0, 0), arm = { bar: { a: q.clone().addScaledVector(ax, -.07), b: q.clone().addScaledVector(ax, .07) }, p: q, kind: 'grip', poleB: [-.35, .9, -.6] };
      m.thing.group.position.copy(q); m.thing.group.rotation.set(0, m.turn + (sg < 0 ? PI : 0), 0); if (m.roll) m.thing.group.rotateZ(m.roll);
      m.fig.draw({ ...R6.stand(G, m.p.toArray(), m.yaw, 1 + m.i, { seed: 2 + m.i }), hands: { [sd]: arm, [sd === 'L' ? 'R' : 'L']: m.i === 0 || m.i === 3 ? HIP : REST }, E: R6.expr(exOf(m.def, E[m.i], R6.EX)) }, { t: 1 }); } } };
}

async function faces(ctx, who) {
  await (await import('./world/studio.js')).build(ctx, { size: 2.4, color: '#cdc4b8' }); const def = ALL[who], p = R6.make(ctx, def), hy = R6.standY(p.G) * .972 + p.G.TL + p.G.R * p.G.neck, K = OWN[who];
  const camAt = () => [0, hy - .02, 4.9, 0, hy - .16, 0, 24];
  return { dur: 6, camAt, cuts: [], noDof: [], update(ts, tc) { const e = K[Math.max(0, Math.min(5, Math.floor(tc + 1e-6)))], [tilt, pitch, lean, h] = BODY[e]; place(ctx, camAt()); ctx.setFocus && ctx.setFocus(4, { max: 0 });
    p.draw({ ...R6.stand(p.G, [0, 0, 0], PI / 2 - .22, 2, { seed: 2 }), lean, head: { tilt, pitch, yaw: 0 }, hands: HANDS[h || 'rest'], E: R6.expr(exOf(def, e, R6.EX)) }, { t: 2 }); } };
}

// ── acting: a list of poses held on the lines; every change is an arc of .3-.45 s with a small dip before it. The feet never move ──
// key: [t, { hands, lean, twist, tilt, pitch, turn (head yaw toward the other), dip }]
function poser(keys, d = .38) {
  const K = keys.map(([t, p, dd]) => ({ t, d: dd || d, p: { lean: 0, twist: 0, tilt: 0, pitch: 0, turn: 0, ...p } }));
  return t => { let i = 0; while (i < K.length - 1 && t >= K[i + 1].t) i++; const B = K[i].p, A = i ? K[i - 1].p : B, x = i ? Math.min(1, (t - K[i].t) / K[i].d) : 1, u = x < 1 ? 1 + 2.1 * (x - 1) ** 3 + 1.1 * (x - 1) ** 2 : 1, o = {};   // (a little past the pose, then back)
    for (const k of ['lean', 'twist', 'tilt', 'pitch', 'turn']) o[k] = lerp(A[k], B[k], u); const w = ss(x); o.hands = Object.fromEntries(['L', 'R'].map(k => [k, w >= 1 ? B.hands[k] : { mix: [A.hands[k], B.hands[k], w] }])); o.dip = Math.sin(PI * Math.min(1, x * 1.6)) * (x < .625 ? 1 : 0) * .022; return o; };
}
const track = (keys, d = .14) => t => { let i = 0; while (i < keys.length - 1 && t >= keys[i + 1][0]) i++; const B = keys[i].slice(1), A = i ? keys[i - 1].slice(1) : B, w = i ? ss(seg(t, keys[i][0], keys[i][0] + d)) : 1; return B.map((b, j) => lerp(A[j], b, w)); };

export async function build(ctx) {
  const v = ctx.Q.get('v') || ''; if (v === 'faces') return faces(ctx, ctx.Q.get('who') || 'barber'); if (v === 'street' || v === 'shop') return four(ctx, v === 'shop');
  ctx.setRange(.1, 900); const own = ctx.Q.get('place') === 'bazaar', S = await (own ? bazaar(ctx, ctx.Q.get('sky') === 'day') : street(ctx, false)), J = ALL.jugaadu, B = ALL.barber, a = tinted(R6.make(ctx, J), S.tint), b = tinted(R6.make(ctx, B), S.tint);
  const pa = [S.x - .62, S.y, S.z + .1], pb = [S.x + .62, S.y, S.z], ya = PI / 2 - .62, yb = PI / 2 + .55;   // both open to the camera, turned to each other
  contact(ctx, pa, .24); contact(ctx, pb, .27);
  const [l1, l2, l3, l4] = [1, 2, 3, 4].map(n => L.TL_(n)), talk = t => [[l1, .5, 2.2], [l2, 2.7, 4.3], [l3, 4.8, 6.5], [l4, 7.0, 8.4]].some(([, x, y]) => t > x && t < y && Math.sin(t * 5.3 + 1) > -.93);
  // the hustler: idea · the whole street · everybody comes · deal?
  const SWEEP = { L: { chest: [.1, .1, -.42], kind: 'fist', palmB: [0, -1, 0], poleB: [-.5, .8, -.4] }, R: { chest: [.3, .52, .06], kind: 'open', palmB: [.7, -.2, .6], dirB: [.45, .9, .25], poleB: [-.4, .7, -.8] } };
  const FINGER = { R: { ...HANDS.finger.R, head: [.15, 2.05, .5] }, L: HIP };   // clear of his curls from this side
  const CROWD = { L: { chest: [.34, .1, -.12], kind: 'open', palmB: [0, -1, .25], dirB: [.85, -.1, .4], poleB: [-.3, .9, -.6] }, R: { chest: [.34, .1, -.12], kind: 'open', palmB: [0, -1, .25], dirB: [.85, -.1, .4], poleB: [-.3, .9, -.6] } }, DEAL = { L: { chest: [.46, .1, -.3], kind: 'open', palmB: [.1, -.5, .8], dirB: [1, 0, .1], poleB: [-.3, .8, -.7] }, R: HIP };
  const pose1 = poser([[0, { hands: HANDS.rest, turn: .1 }], [.42, { hands: FINGER, lean: -.03, tilt: .07, pitch: .08, turn: .16 }], [2.6, { hands: SWEEP, lean: .02, twist: -.16, tilt: -.06, turn: -.3 }], [4.7, { hands: CROWD, lean: .11, tilt: .06, turn: .22 }], [5.6, { hands: HANDS.offer, lean: .06, tilt: -.05, pitch: .05, turn: .2 }, .3], [6.9, { hands: DEAL, lean: .13, tilt: .1, turn: .22 }], [8.75, { hands: HANDS.hips, lean: -.08, pitch: .12, turn: .12 }]]);
  const ex1 = R6.exprTrack([[0, exOf(J, 'calm', R6.EX)], [.38, exOf(J, 'idea', R6.EX)], [2.55, exOf(J, 'smile', R6.EX)], [4.65, exOf(J, 'pitch', R6.EX)], [6.85, exOf(J, 'raise', R6.EX)], [8.7, exOf(J, 'proud', R6.EX)]], 4), eye1 = track([[0, .7, 0], [.34, .3, .9], [1.15, .8, 0], [2.5, -.9, .25], [3.7, .8, 0], [4.6, .8, .1], [6.8, .8, 0], [8.7, .2, .1]]);
  // the barber listens: brow up · looks where the arm shows · sulks, not convinced · thinks at his moustache, then the proud chest
  const TIP = { R: { head: [.82, .98, -.42], kind: 'fist', palmB: [-1, 0, 0], dirB: [.2, -.35, .9], poleB: [.1, .9, -.6] }, L: HIP };
  const pose2 = poser([[0, { hands: HANDS.hips, turn: -.12 }], [1.0, { hands: HANDS.hips, lean: -.05, tilt: -.1, turn: -.2 }], [3.0, { hands: HANDS.rest, lean: .05, twist: -.08, tilt: .05, turn: -.42 }], [5.05, { hands: HANDS.fold, lean: .03, tilt: .09, pitch: -.1, turn: .12 }], [7.3, { hands: TIP, lean: -.02, tilt: -.07, pitch: .05, turn: -.1 }], [8.65, { hands: HANDS.hips, lean: -.1, pitch: .14, turn: -.16 }]], .45);
  const ex2 = R6.exprTrack([[0, exOf(B, 'calm', R6.EX)], [.92, exOf(B, 'raise', R6.EX)], [2.95, exOf(B, 'inspect', R6.EX)], [4.98, exOf(B, 'sulk', R6.EX)], [7.2, exOf(B, 'raise', R6.EX)], [8.6, exOf(B, 'proud', R6.EX)]], 9), eye2 = track([[0, -.8, 0], [2.9, -1, .1], [3.85, -.8, 0], [4.95, .9, -.3], [5.9, -.9, 0], [6.4, .9, -.3], [7.2, .1, .8], [7.95, -.9, 0], [8.6, -.6, 0]]);
  const cam = spline([[0, S.x - .25, 1.42, S.z + 6.9, S.x - .05, 1.12, S.z, 40], [4.8, S.x + .1, 1.4, S.z + 6.2, S.x, 1.14, S.z, 40], [9.6, S.x + .3, 1.38, S.z + 5.6, S.x + .04, 1.18, S.z, 40]], true), camAt = t => cam(t);
  const act = (def, fig, pos, yaw, t, P, X, Y, seed, say) => { const o = P(t), s = R6.stand(fig.G, pos, yaw, t, { seed }), { E, sq } = X(t), [lx, ly] = Y(t), beat = say ? Math.sin(t * 9.2) * .012 : 0;
    fig.draw({ ...s, crouch: s.crouch - o.dip, lean: s.lean + o.lean + beat, twist: o.twist, head: { tilt: s.head.tilt + o.tilt, pitch: o.pitch + beat * 2, yaw: o.turn }, hands: o.hands, sq, E: { ...E, lookX: lx, lookY: ly, ...(say ? R6.talkE(t, 1, seed) : {}) } }, { t }); };
  return { dur: L.DUR, camAt, cuts: [], noDof: [], staging: { establish: 1.5 }, mbMin: () => 4,
    subjects: () => [{ name: 'jugaadu', head: a.J ? a.J.Hc.toArray() : null, feet: pa, key: true }, { name: 'barber', head: b.J ? b.J.Hc.toArray() : null, feet: pb }],
    update(ts, tc) { const q = k => ctx.Q.has(k) ? +ctx.Q.get(k) : null; if (own) S.tick(q('settime') ?? tc); place(ctx, camAt(q('camtime') ?? ts)); ctx.setFocus && ctx.setFocus(5.5, { max: 0 }); act(J, a, pa, ya, tc, pose1, ex1, eye1, 3, talk(tc)); act(B, b, pb, yb, tc, pose2, ex2, eye2, 7, false); } };
}
