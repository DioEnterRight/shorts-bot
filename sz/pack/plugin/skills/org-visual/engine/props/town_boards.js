// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/town_boards.js: protest placards and a town crash board. Units: metres, Y up, front = local +Z. Lettering uses the pack's caption font (core/Montserrat.ttf) with a fallback.
// await load()                          → loads the font (once, before the first placard)
// placard(ctx, { text, seed, w, h })    → { group, GRIP_Y, w, h }   hand-painted cardboard on a wooden stick. Origin = CENTRE of the cardboard (put it above a character's head).
//                                          The back is plain cardboard with the stick and tape (the text is never mirrored). GRIP_Y = height of the grip on the stick from the centre.
// crashBoard(ctx)                       → { group, set({ k }), W, H, CY }   municipal board on two posts: header CRASHES, BEFORE = 8 red cars, NOW = 4 green cars.
//                                          Origin = ground between the posts, front +Z, face centre 1.62 m high, face 2.0 × 1.36 m. k 0–1 reveals the icons (BEFORE, then NOW).
// build(ctx, { kind: 'placard' | 'crashBoard', origin, rot, ...opts }) = the same through the module interface (adds the group to the scene).   Light: any (demo: studio).
import * as THREE from 'three';
import * as M from '../kit/mat.js';
const { G } = M;
let fontOK = false;
export async function load() { if (fontOK) return; try { const f = new FontFace('BoardFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { } fontOK = true; }
const FONT = px => `900 ${px}px BoardFont, "Arial Black", sans-serif`;

function tex(w, h, draw) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return { t, cv, g }; }

// cardboard: irregular outline (alpha), corrugation, darker edges, stains
function cardboard(g, w, h, R, back) {
  const j = () => (R() - .5) * w * .035, P = [[14 + j(), 14 + j()], [w - 14 + j(), 12 + j()], [w - 12 + j(), h - 14 + j()], [w * .55 + j(), h - 10 + j() * .5], [12 + j(), h - 16 + j()]];
  g.clearRect(0, 0, w, h); g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.save(); g.clip();
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, back ? '#c9ad84' : '#dcc39a'); gr.addColorStop(1, back ? '#b89a70' : '#cdb084'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = .10; g.strokeStyle = '#7a5d38'; g.lineWidth = 1.5; for (let y = 6; y < h; y += 9) { g.beginPath(); g.moveTo(0, y + (R() - .5) * 2); g.lineTo(w, y + (R() - .5) * 2); g.stroke(); }
  g.globalAlpha = .08; for (let i = 0; i < 90; i++) { g.fillStyle = R() < .5 ? '#fff6dc' : '#6b4f2c'; g.beginPath(); g.arc(R() * w, R() * h, 2 + R() * 9, 0, 7); g.fill(); }
  g.globalAlpha = 1; const ed = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .68); ed.addColorStop(0, 'rgba(90,60,25,0)'); ed.addColorStop(1, 'rgba(90,60,25,.28)'); g.fillStyle = ed; g.fillRect(0, 0, w, h);
  g.restore(); g.strokeStyle = 'rgba(105,78,44,.9)'; g.lineWidth = 5; g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.stroke();
}
// brush lettering: every letter slightly turned and shifted, a lighter second stroke
function brush(g, txt, cx, cy, px, col, R, maxW) {
  g.font = FONT(px); g.textBaseline = 'middle'; g.textAlign = 'left'; let wd = 0; const ws = [...txt].map(ch => { const m = g.measureText(ch).width * .98; wd += m; return m; });
  const sc = Math.min(1, maxW / wd); let x = cx - wd * sc / 2;
  [...txt].forEach((ch, i) => { g.save(); g.translate(x + ws[i] * sc / 2, cy + (R() - .5) * px * .07); g.rotate((R() - .5) * .09); g.scale(sc * (1 + (R() - .5) * .06), 1 + (R() - .5) * .08); g.textAlign = 'center';
    g.fillStyle = col; g.fillText(ch, 0, 0); g.globalAlpha = .22; g.fillStyle = '#ffffff'; g.fillText(ch, -px * .018, -px * .022); g.globalAlpha = 1; g.restore(); x += ws[i] * sc; });
}

export function placard(ctx, { text = 'MORE LIGHTS!', seed = 1, w = .88, h = .58 } = {}) {
  const R = M.rng(seed * 977 + 13), PW = 704, PH = Math.round(PW * h / w), words = text.split(' '), l1 = words.slice(0, Math.ceil(words.length / 2)).join(' '), l2 = words.slice(Math.ceil(words.length / 2)).join(' ');
  const col = seed % 2 ? '#c2201a' : '#1c1a22';
  const F = tex(PW, PH, (g, W, H) => { cardboard(g, W, H, R, false); const big = l2.length > 8 ? .40 : .36;
    brush(g, l1, W / 2, H * (l2 ? .30 : .5), H * (l1.length <= 4 ? .40 : .34), col, R, W * .84); if (l2) brush(g, l2, W / 2, H * .70, H * (l2.length > 8 ? .26 : big), col, R, W * .86); });
  const R2 = M.rng(seed * 977 + 13), B = tex(PW, PH, (g, W, H) => { g.save(); g.translate(W, 0); g.scale(-1, 1); cardboard(g, W, H, R2, true); g.restore();
    g.fillStyle = 'rgba(236,228,200,.85)'; for (const y of [.22, .72]) { g.save(); g.translate(W / 2, H * y); g.rotate((R2() - .5) * .2); g.fillRect(-W * .09, -H * .045, W * .18, H * .09); g.restore(); } });
  const group = new THREE.Group(); group.name = 'placard';
  const mk = (t, ry, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: .92, metalness: 0, alphaTest: .5, envMapIntensity: .5 })); m.rotation.y = ry; m.position.z = z; m.castShadow = true; m.receiveShadow = true; return m; };
  const front = mk(F.t, 0, .004), back = mk(B.t, Math.PI, -.004); back.castShadow = false;
  const stick = G.mesh(G.rbox(.034, 1.3, .02, .004), M.matte('#b08a58', .8), 0, -.52, -.016);
  group.add(front, back, stick); group.rotation.z = (R() - .5) * .08;
  const outer = new THREE.Group(); outer.name = 'placardRig'; outer.add(group);
  return { group: outer, GRIP_Y: -.86, w, h };
}

const carIcon = (g, x, y, s, col) => { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = col;
  g.beginPath(); g.roundRect(-50, -8, 100, 30, 9); g.fill(); g.beginPath(); g.moveTo(-30, -6); g.quadraticCurveTo(-22, -36, 0, -36); g.lineTo(14, -36); g.quadraticCurveTo(30, -34, 38, -6); g.closePath(); g.fill();
  g.fillStyle = '#f6f3ea'; g.beginPath(); g.roundRect(-20, -29, 20, 18, 4); g.fill(); g.beginPath(); g.roundRect(5, -29, 20, 18, 4); g.fill();
  g.fillStyle = '#22242a'; for (const wx of [-28, 28]) { g.beginPath(); g.arc(wx, 22, 12, 0, 7); g.fill(); } g.fillStyle = '#f6f3ea'; for (const wx of [-28, 28]) { g.beginPath(); g.arc(wx, 22, 5, 0, 7); g.fill(); } g.restore(); };

export function crashBoard(ctx) {
  const W = 2.0, H = 1.36, CY = 1.62, PW = 1024, PH = Math.round(PW * H / W); let nB = -1, nN = -1;
  const F = tex(PW, PH, () => {});
  const paint = (b, n) => { const g = F.g, w = PW, h = PH; g.clearRect(0, 0, w, h); g.fillStyle = '#f6f3ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b3a78'; g.fillRect(0, 0, w, h * .215); g.fillStyle = '#ffffff'; g.font = FONT(h * .15); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CRASHES', w / 2, h * .118);
    g.textAlign = 'left'; g.fillStyle = '#1c1a22'; g.font = FONT(h * .085); g.fillText('BEFORE', w * .045, h * .315); g.fillText('NOW', w * .045, h * .665);
    g.strokeStyle = 'rgba(28,26,34,.18)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w * .04, h * .595); g.lineTo(w * .96, h * .595); g.stroke();
    for (let i = 0; i < b; i++) carIcon(g, w * (.105 + i * .113), h * .46, w / 1024 * .92, '#c8231c');
    for (let i = 0; i < n; i++) carIcon(g, w * (.105 + i * .113), h * .815, w / 1024 * .92, '#2f9a4c');
    g.strokeStyle = '#1b3a78'; g.lineWidth = 10; g.strokeRect(5, 5, w - 10, h - 10); F.t.needsUpdate = true; };
  const group = new THREE.Group(); group.name = 'crashBoard';
  const alu = new THREE.MeshStandardMaterial({ color: '#c9ced4', metalness: .85, roughness: .38, envMapIntensity: 1.1 });
  group.add(G.mesh(G.rbox(W + .1, H + .1, .05, .012), alu, 0, CY, -.03));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshStandardMaterial({ map: F.t, roughness: .55, metalness: 0, envMapIntensity: .6 })); face.position.set(0, CY, .001); face.receiveShadow = true; group.add(face);
  for (const x of [-(W / 2 - .18), W / 2 - .18]) { group.add(G.mesh(new THREE.CylinderGeometry(.034, .034, 2.42, 14), alu, x, 1.21, -.085)); group.add(G.mesh(new THREE.CylinderGeometry(.07, .08, .05, 14), M.matte('#6b7078', .6), x, .025, -.085));
    for (const y of [CY - .45, CY + .45]) group.add(G.mesh(G.rbox(.12, .06, .06, .01), alu, x, y, -.07)); }
  const set = ({ k = 1 } = {}) => { const b = Math.round(8 * Math.min(1, Math.max(0, k * 2))), n = Math.round(4 * Math.min(1, Math.max(0, k * 2 - 1))); if (b !== nB || n !== nN) { nB = b; nN = n; paint(b, n); } };
  set({ k: 1 });
  return { group, set, W, H, CY };
}

export async function build(ctx, { kind = 'placard', origin = [0, 0, 0], rot = 0, ...o } = {}) {
  if (kind === 'placard') await load();
  const it = kind === 'crashBoard' ? crashBoard(ctx) : placard(ctx, o); it.group.position.set(origin[0], origin[1], origin[2]); it.group.rotation.y = rot; ctx.scene.add(it.group); return it;
}

// demo ?m=props/town_boards: the boards on the brick square of the town (sets/town_square_demo.js, after state, town_gold; the low sun from the west grazes their fronts at about 55°).
//   t0 two placards from the front · t1 a placard from behind · t2 the crash board · t3 board and placards together, the board half revealed (k = .5). ?bare=1 = studio instead of the town.
export async function demo(ctx) {
  await load();
  const bare = ctx.Q.get('bare') === '1', P = [14, 0, -13];
  let sky = null;
  if (bare) await (await import('../world/studio.js')).build(ctx, { size: 2 });
  else { const TK = await import('../sets/town_kit.js'); sky = await TK.townSky(ctx, ['town_gold']); const T = await (await import('../sets/town_square_demo.js')).assemble(ctx); T.set({ after: 1 }); }
  // local (front +Z) → world: the group turned by rot (front toward the south-west, 55° off the sun)
  const rot = bare ? 0 : -.607, cr = Math.cos(rot), sr = Math.sin(rot), W = (x, y, z) => bare ? [x, y, z] : [P[0] + x * cr + z * sr, y, P[2] - x * sr + z * cr], a = placard(ctx, { text: 'MORE LIGHTS!', seed: 1 }), b = placard(ctx, { text: 'TOO DANGEROUS!', seed: 2 }), cb = crashBoard(ctx);
  const at = (o, x, y, z, ry = 0) => { o.group.position.set(...W(x, y, z)); o.group.rotation.y = rot + ry; ctx.scene.add(o.group); };
  at(cb, 0, 0, 0); at(a, -.62, 1.17, 1.4, .12); at(b, .55, 1.12, 1.55, -.18);   /* placards stand with their sticks on the ground in front of the board */
  const V = [[[0, 1.35, 7.3], [-.04, 1.25, 1.45], 36], [[1.7, 1.45, -.1], [-.2, 1.3, 1.6], 40], [[0, 1.55, 5.6], [0, 1.45, 0], 42], [[-2.6, 1.7, 7.2], [0, 1.35, .6], 44]];
  return { dur: 4, update(t) { const i = Math.max(0, Math.min(3, Math.floor(t + 1e-4))), v = V[i];
    if (sky) { ctx.setState('town_gold', false, true); ctx.setShadow({ cx: P[0], cz: P[2], half: 20 }); }
    cb.set({ k: i === 3 ? .5 : 1 }); ctx.setCam(W(...v[0]), W(...v[1]), v[2]); ctx.setFocus(6, { max: 0 }); } };
}
