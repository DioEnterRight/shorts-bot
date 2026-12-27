// props/heist.js: story props of the episode "train-robbery" (the 1963 mail train robbery), in the pack's prop style (rounded edges, kit/mat.js and lantern.js
// materials, real size; hand props drawn 1.4x so they read on a phone). Units: metres, Y up. Nothing adds itself to the scene.
// signal(ctx)   -> { group, glove, battery, wire, set({ green, red, cover }) }: a two-aspect colour-light railway signal on a lattice-free steel post: black head with two hooded lamps
//                  (green on top, red below), a back plate, a short ladder; a leather glove that drops over the green hood (cover 0 = in the hand position above, 1 = on the hood),
//                  a 6-volt battery box on the ballast with two clipped leads up to the red lamp. Origin = foot of the post on the ground; lamps face +Z.
//                  Lamp centres in local space: GREEN = [0, 2.42, .16], RED = [0, 2.08, .16]. set() switches each aspect (0-1, glow + point light).
// sack(ctx, seed) -> { group }: a canvas mail sack (lumpy lathe body, tied neck, two red stripes and a brass seal tag). Origin = centre of the bottom; height .78, width .5.
// crateTable(ctx) -> { group, top }: an upturned packing crate used as a table (0.9 x 0.62 x 0.62 m), top = height of the lid.
// boardGame(ctx)  -> { group, prints, set({ dust }) }: a square folding board game (0.66 m, drawn 1.4x), coloured squares round the edge, a coin emblem in the middle (no brand,
//                  no lettering), six tokens, two dice, stacks of banknotes on it. prints = police powder fingerprints that appear with dust 0-1. Origin = centre of the board bottom.
// ketchup(ctx)    -> { group }: a red sauce bottle (glass, cap, no label text), 0.22 m (hand prop 1.4x).
// note(ctx, kind) -> Mesh: one banknote (1963 ten-pound brown or one-pound green), 0.15 x 0.085 m (1.4x).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as util from '../core/util.js';
import * as M from '../kit/mat.js';
import { additive } from './lantern.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const clean = g => { const y = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(y.attributes)) if (!['position', 'normal', 'uv'].includes(k)) y.deleteAttribute(k); y.clearGroups(); return y; };
const merge = list => mergeGeometries(list.map(clean), false);
const box = (sx, sy, sz, x, y, z, r = .008) => new RoundedBoxGeometry(sx, sy, sz, 2, Math.min(r, sx * .45, sy * .45, sz * .45)).translate(x, y, z);
const rng = seed => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const std = (color, rough = .6, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
const shadowed = G => { G.traverse(o => { if (o.isMesh && !o.material.transparent) { o.castShadow = true; o.receiveShadow = true; } }); return G; };

let _glow = null;
const glowTex = () => _glow || (_glow = util.canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.22, 'rgba(255,255,255,.5)'); gr.addColorStop(.6, 'rgba(255,255,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
const halo = (col, size) => { const s = new THREE.Sprite(additive(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(...col), opacity: 0 }))); s.scale.setScalar(size); s.renderOrder = 5; return s; };

// ── SIGNAL ──────────────────────────────────────────────────────────────────────────────────────────────
export const GREEN = [0, 2.42, .16], RED = [0, 2.08, .16];
export function signal(ctx) {
  const G = new THREE.Group(); G.name = 'signal';
  const black = std('#16171b', .55, .3), grey = std('#5d6168', .6, .5), base = std('#8b8478', .95);
  G.add(new THREE.Mesh(merge([box(.5, .16, .5, 0, .08, 0, .03)]), base));                                           // concrete footing
  G.add(new THREE.Mesh(merge([new THREE.CylinderGeometry(.07, .085, 2.0, 18).translate(0, 1.08, 0), new THREE.CylinderGeometry(.1, .1, .05, 18).translate(0, .18, 0)]), grey));   // post
  const head = [box(.38, .78, .16, 0, 2.25, 0, .05), box(.46, .86, .03, 0, 2.25, -.09, .03)];                         // head + back plate
  for (const y of [GREEN[1], RED[1]]) { const hood = new THREE.CylinderGeometry(.13, .13, .16, 22, 1, true, -PI * .7, PI * 1.4).rotateX(PI / 2).translate(0, y, .14); head.push(hood); }
  G.add(new THREE.Mesh(merge(head), black));
  const ring = []; for (const y of [GREEN[1], RED[1]]) ring.push(new THREE.TorusGeometry(.105, .014, 8, 24).translate(0, y, .085)); G.add(new THREE.Mesh(merge(ring), std('#2a2b30', .4, .6)));
  // ladder at the back of the post
  const lad = [box(.025, 1.9, .025, -.16, 1.05, -.16), box(.025, 1.9, .025, .16, 1.05, -.16)]; for (let i = 0; i < 6; i++) lad.push(box(.34, .022, .022, 0, .35 + i * .3, -.16, .006)); G.add(new THREE.Mesh(merge(lad), grey));
  // lenses (emissive) + halos + point lights
  const lens = (col) => new THREE.MeshStandardMaterial({ color: '#111', emissive: new THREE.Color(...col), emissiveIntensity: 0, roughness: .2 });
  const gM = lens([.2, 1, .45]), rM = lens([1, .12, .06]);
  const gL = new THREE.Mesh(new THREE.CircleGeometry(.095, 24), gM); gL.position.set(0, GREEN[1], .095); const rL = new THREE.Mesh(new THREE.CircleGeometry(.095, 24), rM); rL.position.set(0, RED[1], .095); G.add(gL, rL);
  const gH = halo([.3, 1, .5], 1.2), rH = halo([1, .2, .1], 1.1); gH.position.set(...GREEN).setZ(.2); rH.position.set(...RED).setZ(.2); G.add(gH, rH);
  const gP = new THREE.PointLight(new THREE.Color(.3, 1, .45), 0, 9, 2), rP = new THREE.PointLight(new THREE.Color(1, .15, .08), 0, 10, 2); gP.position.set(0, GREEN[1], .5); rP.position.set(0, RED[1], .5); G.add(gP, rP);
  // glove: a stuffed leather work glove (palm + four fingers + thumb + cuff), drawn 1.4x
  const glove = new THREE.Group(); glove.name = 'glove'; const lea = std('#4a3020', .75);
  const gl = [box(.13, .15, .05, 0, 0, 0, .02), box(.09, .07, .055, 0, -.1, 0, .02)];
  for (let i = 0; i < 4; i++) gl.push(new THREE.CapsuleGeometry(.016, .07 - Math.abs(i - 1.5) * .012, 4, 8).translate(-.045 + i * .03, .11, 0));
  gl.push(new THREE.CapsuleGeometry(.017, .05, 4, 8).rotateZ(.9).translate(.08, .02, 0));
  glove.add(new THREE.Mesh(merge(gl), lea)); glove.scale.setScalar(1.4); G.add(glove);
  // battery: a grey 6 V lantern battery box with two brass terminals and red + black leads up the post to the red lamp
  const battery = new THREE.Group(); battery.name = 'battery';
  battery.add(new THREE.Mesh(merge([box(.24, .26, .18, 0, .13, 0, .02)]), std('#3e4a3a', .7)), new THREE.Mesh(merge([new THREE.CylinderGeometry(.018, .018, .04, 10).translate(-.06, .28, 0), new THREE.CylinderGeometry(.018, .018, .04, 10).translate(.06, .28, 0)]), std('#c6a052', .35, .85)));
  battery.add(new THREE.Mesh(merge([box(.2, .07, .005, 0, .15, .092, .003)]), std('#e6ddc4', .8)));                 // blank paper label
  battery.scale.setScalar(1.4); battery.position.set(.25, .0, -.62); G.add(battery);   // behind the post (away from the lamps)
  const wire = new THREE.Group(); G.add(wire);
  const lead = (col, dx) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(.25 + dx * 1.4, .4, -.62), V(.2, .22, -.4), V(.1, .3, -.12), V(.09, 1.4, -.02), V(.15, RED[1] - .1, .1)]), 40, .008, 6), std(col, .5));
  wire.add(lead('#b81d1d', -.06), lead('#111111', .06));
  shadowed(G); for (const o of [gL, rL]) o.castShadow = false;
  const gloveUp = V(.35, 2.95, .45), gloveOn = V(0, GREEN[1] + .02, .2);
  return { group: G, glove, battery, wire, green: GREEN, red: RED,
    set({ green = 1, red = 0, cover = 0 } = {}) {
      const g = green * (1 - .97 * cover);
      gM.emissiveIntensity = 6 * g; gH.material.opacity = .85 * g; gP.intensity = 3.5 * g;
      rM.emissiveIntensity = 5 * red; rH.material.opacity = .6 * red; rP.intensity = 5 * red;
      glove.position.lerpVectors(gloveUp, gloveOn, cover); glove.rotation.set(-.25 * cover, 0, .35 * (1 - cover)); wire.visible = true;
    } };
}

// ── MAIL SACK ───────────────────────────────────────────────────────────────────────────────────────────
let _canvas = null;
const canvasMat = () => _canvas || (_canvas = (() => { const t = util.canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#c9b48a'; g.fillRect(0, 0, w, h); const r = rng(7);
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${90 + r() * 60},${70 + r() * 50},${40 + r() * 30},${.08 + r() * .1})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.fillStyle = '#a8322b'; g.fillRect(0, h * .55, w, h * .045); g.fillRect(0, h * .63, w, h * .045); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: .95 }); })());
export function sack(ctx, seed = 1) {
  const G = new THREE.Group(); G.name = 'sack'; const r = rng(seed * 31 + 7);
  const prof = [[0, 0], [.2, .01], [.25, .08], [.26, .25], [.245, .42], [.2, .55], [.12, .62], [.06, .66], [.05, .7], [.09, .78], [0, .79]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(prof, 28); const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .08 * Math.sin(a * 3 + seed) * Math.sin(y * 9 + seed * 2) + .04 * Math.sin(a * 7 + y * 13);
    if (y > .02 && y < .62) { p.setX(i, x * k); p.setZ(i, z * k * .88); } }
  geo.computeVertexNormals(); G.add(new THREE.Mesh(geo, canvasMat()));
  G.add(new THREE.Mesh(new THREE.TorusGeometry(.058, .016, 8, 18).rotateX(PI / 2).translate(0, .66, 0), M.rope ? M.rope() : std('#b59c6f', .9)));   // tie
  const tag = new THREE.Mesh(merge([box(.06, .045, .006, .07, .6, .03, .002)]), std('#c9a14d', .35, .85)); tag.rotation.z = .2 + r() * .2; G.add(tag);
  G.scale.setScalar(1.0); return { group: shadowed(G) };
}

// ── CRATE TABLE ─────────────────────────────────────────────────────────────────────────────────────────
export function crateTable(ctx) {
  const G = new THREE.Group(); G.name = 'crateTable'; const W = .9, H = .62, D = .62;
  const wood = M.wood ? M.wood({ col: '#a07a52', boards: 4, tile: .9, worn: .4, seed: 5 }) : std('#a07a52', .8);
  const parts = []; for (let i = 0; i < 4; i++) parts.push(box(W, .14, .02, 0, .08 + i * .155, D / 2 - .01, .01), box(W, .14, .02, 0, .08 + i * .155, -D / 2 + .01, .01));
  for (let i = 0; i < 4; i++) parts.push(box(.02, .14, D, W / 2 - .01, .08 + i * .155, 0, .01), box(.02, .14, D, -W / 2 + .01, .08 + i * .155, 0, .01));
  for (let i = 0; i < 5; i++) parts.push(box(W + .02, .02, .118, 0, H - .01, -D / 2 + .06 + i * .125, .008));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) parts.push(box(.05, H, .05, sx * (W / 2 - .03), H / 2, sz * (D / 2 - .03), .01));
  const g = merge(parts); M.G && M.G.boxUV ? M.G.boxUV(g) : null; G.add(new THREE.Mesh(g, wood));
  return { group: shadowed(G), top: H };
}

// ── BANKNOTES ───────────────────────────────────────────────────────────────────────────────────────────
const noteTex = {};
const noteMat = kind => noteTex[kind] || (noteTex[kind] = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .85, map: util.canvasTex(128, 72, (g, w, h) => {
  const [bg, ink, lite] = kind === 'ten' ? ['#b88a5c', '#5a3519', '#d8b88e'] : ['#8fae84', '#2f4d2c', '#c3d8b8'];
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); g.lineWidth = 1; g.strokeRect(10, 10, w - 20, h - 20);
  g.fillStyle = lite; g.beginPath(); g.ellipse(w * .72, h / 2, 17, 21, 0, 0, 2 * PI); g.fill(); g.strokeStyle = ink; g.stroke();
  g.fillStyle = ink; g.font = 'bold 26px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('£', w * .28, h / 2 + 1);
  for (let i = 0; i < 6; i++) { g.globalAlpha = .35; g.beginPath(); g.moveTo(14, 16 + i * 8); g.bezierCurveTo(w * .3, 10 + i * 9, w * .5, 26 + i * 6, w - 14, 14 + i * 9); g.stroke(); } g.globalAlpha = 1; }) }));
export function note(ctx, kind = 'ten') { const m = new THREE.Mesh(new THREE.PlaneGeometry(.15, .085).rotateX(-PI / 2), noteMat(kind)); m.castShadow = true; m.receiveShadow = true; return m; }
const stack = (kind, n) => { const G = new THREE.Group(); const body = new THREE.Mesh(merge([box(.15, .012 * n, .085, 0, .006 * n, 0, .003)]), std(kind === 'ten' ? '#a87d52' : '#86a37b', .9)); G.add(body);
  const top = note(null, kind); top.position.y = .012 * n + .001; G.add(top); const band = new THREE.Mesh(merge([box(.03, .012 * n + .004, .089, 0, .006 * n, 0, .002)]), std('#efe7d2', .8)); G.add(band); return G; };

// ── BOARD GAME ──────────────────────────────────────────────────────────────────────────────────────────
export function boardGame(ctx) {
  const G = new THREE.Group(); G.name = 'boardGame'; const S = .66, K = 1.4; const r = rng(11);
  const tex = util.canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#e7e2cc'; g.fillRect(0, 0, w, h); const n = 9, c = w / (n + 2.6), cols = ['#8b4b2f', '#7ec2e0', '#c94d8f', '#e88a2a', '#d23b2f', '#f2cf2f', '#3c9a4a', '#2f53a8'];
    const sq = (x, y, ww, hh, col, band) => { g.fillStyle = '#f2eedc'; g.fillRect(x, y, ww, hh); g.strokeStyle = '#2a2620'; g.lineWidth = 2; g.strokeRect(x, y, ww, hh); if (band) { g.fillStyle = col; band(x, y, ww, hh); } };
    const C = c * 1.3;
    g.fillStyle = '#f2eedc'; for (const [x, y] of [[0, 0], [w - C, 0], [0, h - C], [w - C, h - C]]) { g.fillRect(x, y, C, C); g.strokeStyle = '#2a2620'; g.lineWidth = 2; g.strokeRect(x, y, C, C); }
    for (let i = 0; i < n; i++) { const col = cols[Math.floor(i / 2.3) % cols.length], s = C + i * c;
      sq(s, h - C, c, C, col, (x, y, ww) => g.fillRect(x, y, ww, C * .24)); sq(s, 0, c, C, cols[(Math.floor(i / 2.3) + 4) % 8], (x, y, ww) => g.fillRect(x, y + C * .76, ww, C * .24));
      sq(0, s, C, c, cols[(Math.floor(i / 2.3) + 2) % 8], (x, y, ww, hh) => g.fillRect(x + C * .76, y, C * .24, hh)); sq(w - C, s, C, c, cols[(Math.floor(i / 2.3) + 6) % 8], (x, y, ww, hh) => g.fillRect(x, y, C * .24, hh)); }
    g.fillStyle = '#bfe0c6'; g.fillRect(C, C, w - 2 * C, h - 2 * C);
    g.save(); g.translate(w / 2, h / 2); g.rotate(-.6); g.fillStyle = '#d63a2c'; g.fillRect(-110, -36, 220, 72); g.strokeStyle = '#2a2620'; g.lineWidth = 4; g.strokeRect(-110, -36, 220, 72);
    g.fillStyle = '#f5c842'; g.beginPath(); g.arc(0, 0, 26, 0, 2 * PI); g.fill(); g.stroke(); g.fillStyle = '#2a2620'; g.font = 'bold 34px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('£', 0, 2); g.restore();
  });
  const top = new THREE.MeshStandardMaterial({ map: tex, roughness: .55 }), side = std('#1d3b2a', .6);
  const brd = new THREE.Mesh(new THREE.BoxGeometry(S, .014, S), [side, side, top, side, side, side]); brd.position.y = .007; G.add(brd);
  const crease = new THREE.Mesh(new THREE.PlaneGeometry(S, .004).rotateX(-PI / 2), std('#5a5444', .8)); crease.position.y = .0145; G.add(crease);
  // tokens (little pewter pieces) and dice
  const pew = std('#9ea3a9', .3, .9);
  const tok = [[-.27, -.29], [-.22, -.3], [.29, .1], [.3, -.18], [-.29, .2], [.05, .29]];
  tok.forEach(([x, z], i) => { const t = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.012, 0], [.012, .004], [.006, .01], [.005, .022], [.009, .03], [0, .036]].map(([a, b]) => new THREE.Vector2(a, b)), 14), pew); t.position.set(x, .014, z); t.rotation.y = r() * 6; G.add(t); });
  const die = (x, z, ry) => { const d = new THREE.Mesh(new RoundedBoxGeometry(.026, .026, .026, 2, .005), std('#f5f2ea', .35)); d.position.set(x, .027, z); d.rotation.y = ry; G.add(d);
    const pips = []; for (const [px, pz] of [[0, 0], [-.007, -.007], [.007, .007]]) pips.push(new THREE.SphereGeometry(.0028, 6, 4).translate(px, .0132, pz)); const pm = new THREE.Mesh(merge(pips), std('#1a1a1a', .5)); d.add(pm); };
  die(.06, -.05, .4); die(.1, -.02, 1.1);
  // banknotes: stacks on the board corner and loose notes
  const st1 = stack('ten', 6); st1.position.set(-.18, .014, -.12); st1.rotation.y = .3; G.add(st1);
  const st2 = stack('one', 4); st2.position.set(-.08, .014, .14); st2.rotation.y = -.5; G.add(st2);
  for (let i = 0; i < 5; i++) { const n = note(ctx, i % 2 ? 'one' : 'ten'); n.position.set(.12 + r() * .14 - .07, .016 + i * .0015, .12 + r() * .1); n.rotation.y = r() * 3; G.add(n); }
  // fingerprints: powder-white whorls on a transparent layer just above the board
  const fp = util.canvasTex(512, 512, (g, w, h) => { g.clearRect(0, 0, w, h); const rr = rng(23);
    const whorl = (cx, cy, s, a) => { g.save(); g.translate(cx, cy); g.rotate(a); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.2;
      for (let k = 1; k <= 9; k++) { g.beginPath(); g.ellipse(0, 0, s * k / 9, s * 1.35 * k / 9, 0, PI * (.1 + rr() * .2), PI * (2.0 + rr() * .2)); g.stroke(); } g.restore(); };
    for (const [x, y, s, a] of [[118, 400, 24, .3], [160, 380, 22, .1], [196, 372, 21, -.1], [232, 378, 20, -.3], [92, 448, 26, .9], [370, 150, 23, 2.6], [404, 128, 21, 2.4], [440, 130, 20, 2.2], [455, 210, 25, 1.4]]) whorl(x, y, s, a); });
  const prints = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-PI / 2), new THREE.MeshStandardMaterial({ map: fp, transparent: true, opacity: 0, depthWrite: false, roughness: .9, emissive: new THREE.Color(.9, .9, .85), emissiveIntensity: 0, emissiveMap: fp }));
  prints.position.y = .0152; prints.renderOrder = 3; G.add(prints);
  shadowed(G); G.scale.setScalar(K);
  return { group: G, prints, set({ dust = 0 } = {}) { prints.material.opacity = dust; prints.material.emissiveIntensity = .35 * dust; prints.visible = dust > .001; } };
}

// ── KETCHUP BOTTLE ──────────────────────────────────────────────────────────────────────────────────────
export function ketchup(ctx) {
  const G = new THREE.Group(); G.name = 'ketchup';
  const prof = [[0, 0], [.03, 0], [.034, .01], [.034, .085], [.026, .115], [.014, .14], [.012, .155], [0, .155]].map(([x, y]) => new THREE.Vector2(x, y));
  G.add(new THREE.Mesh(new THREE.LatheGeometry(prof, 24), new THREE.MeshPhysicalMaterial({ color: '#a8140e', roughness: .15, clearcoat: 1, clearcoatRoughness: .1 })));
  G.add(new THREE.Mesh(new THREE.CylinderGeometry(.0145, .0145, .022, 16).translate(0, .164, 0), std('#f1ede2', .4)));
  G.add(new THREE.Mesh(new THREE.CylinderGeometry(.0345, .0345, .04, 24, 1, true).translate(0, .055, 0), std('#efe6c8', .7)));   // blank paper label band
  G.scale.setScalar(1.4); return { group: shadowed(G) };
}
