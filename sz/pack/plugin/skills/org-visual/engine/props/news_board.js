// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/news_board.js: an INVESTIGATION BOARD of a newsroom, portrait (fits a 9:16 frame whole): cork panel in an aluminium frame on legs with feet,
// a marker tray with three markers, a header strip, big cards pinned in two waves (max 3 cards per wave in a fixed grid, no overlaps, large type),
// red threads only between cards, a marker ring. All texts are generic and fictional (o.text replaces any of BOARD_TEXT).
// Units: metres; the board stands on the floor at the group origin and faces +Z of its group; cork 1.3 × 1.75 m, bottom edge 0.55 m above the floor.
// build(ctx, o) → { group, center, normal, spots: { editor, reporter }, set({ wave, thread, ring, threads2 }), update(t) }
//   o.origin [x, y, z] (floor point, default BOARD_ORIGIN, a far spot), o.rot (Y rotation; 0 = faces +Z), o.text { head, person, role, note, verb, amount,
//   unit, what, source, badge, title2, line2, clip1 [4 lines], date1, clip2, date2 }, o.state (initial set() values; default wave 1, everything drawn)
//   wave 1: a person card (faceless silhouette) on top, a money card below, a thread between them and a marker ring around the amount;
//   wave 2: a dark red card on top, two newspaper clippings below, two threads. thread / threads2 / ring are 0…1 progress values (the film used 0.35–0.45 s).
// Light: any interior state (the demo: the newsroom of sets/news.js in news_day).
// Example: const b = await build(ctx, { origin: [2, 0, -3000], rot: Math.PI / 2, text: { person: 'WITNESS' } }); b.set({ wave: 2, threads2: 1 });
// Demo: ?m=props/news_board: the board at its place in the newsroom (beside the meeting room), 4 views (?wave=2).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTex, clamp, rng } from '../core/util.js';

export const BOARD_ORIGIN = [0, 0, -6400];
export const BOARD_TEXT = { head: 'THE DAILY LEDGER  ·  INVESTIGATION', person: 'CONTRACTOR', role: 'CITY BUILDING PERMITS', note: 'NAME WITHHELD', verb: 'PAID', amount: '$4.8', unit: 'MILLION',
  what: 'IN CITY CONTRACTS', source: 'IN TWO YEARS · SOURCE: RECORDS', badge: 'AIDE', title2: 'CHIEF OF STAFF', line2: 'SIGNED THE PERMITS',
  clip1: ['CITY HALL', 'AUDIT FINDS', 'FUNDS MISSING', 'FROM BUDGET'], date1: 'JUNE 2018', clip2: ['PORT CHIEF', 'RESIGNS', 'AFTER PROBE', 'INTO PERMITS'], date2: 'NOV. 2019' };
// small helpers: cached plain materials, a bevelled box and a cylinder standing on y
const _mats = {};
const mat = (c, r = .7, o = {}) => { const k = c + r + JSON.stringify(o); return _mats[k] || (_mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o })); };
function rbox(w, h, d, m, x = 0, y = 0, z = 0, r = .012, parent) { const o = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.2, h / 2.2, d / 2.2)), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; }
function cyl(rt, rb, h, m, x, y, z, seg = 16, parent) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; }
const F = (w, px, fam = 'CapFont, Helvetica, sans-serif') => `${w} ${px}px ${fam}`;
const PPM = 900;   // px per metre of a card
function cardTex(w, h, draw, bg = '#f4efe2') { return canvasTex(Math.round(w * PPM), Math.round(h * PPM), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); draw(g, W, H); g.strokeStyle = 'rgba(0,0,0,.14)'; g.lineWidth = 4; g.strokeRect(2, 2, W - 4, H - 4); }); }
const fit = (g, txt, maxW, px, w = 900, fam) => { let p = px; g.font = F(w, p, fam); while (g.measureText(txt).width > maxW && p > 10) { p -= 2; g.font = F(w, p, fam); } return p; };
const center = (g, txt, y, W, px, col, w = 900, fam) => { fit(g, txt, W * .9, px, w, fam); g.fillStyle = col; g.textAlign = 'center'; g.fillText(txt, W / 2, y); g.textAlign = 'left'; };

export async function build(ctx, o = {}) {
  const { scene } = ctx, G = new THREE.Group(); G.name = 'newsBoard'; scene.add(G);
  try { const f = new FontFace('CapFont', 'url(core/Montserrat.ttf)', { weight: '100 900' }); await f.load(); document.fonts.add(f); } catch (e) { console.warn('news_board: CapFont did not load (core/Montserrat.ttf), using Helvetica'); }
  const T = { ...BOARD_TEXT, ...(o.text || {}) }, st = { wave: 1, thread: 1, ring: 1, threads2: 1, ...(o.state || {}) };
  const yaw = o.rot ?? 0;   // the board faces +Z of the group (yaw turns it)
  G.position.set(...(o.origin || BOARD_ORIGIN)); G.rotation.y = yaw;
  const alu = mat('#b9bdc2', .4, { metalness: .5 }), dark = mat('#2b2d31', .5);
  const cork = new THREE.MeshStandardMaterial({ map: canvasTex(400, 540, (g, W, H) => { g.fillStyle = '#b98b5b'; g.fillRect(0, 0, W, H); const R = rng(5); for (let i = 0; i < 5000; i++) { g.fillStyle = R() > .5 ? 'rgba(90,55,25,.3)' : 'rgba(235,200,150,.28)'; g.fillRect(R() * W, R() * H, 1 + R() * 2, 1 + R() * 2); } }), roughness: .95 });
  const BW = 1.3, BH = 1.75, Y0 = .55;   // portrait cork, bottom 0.55 m above the floor
  const panel = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, .03), [dark, dark, dark, dark, cork, dark]); panel.position.set(0, Y0 + BH / 2, 0); panel.castShadow = panel.receiveShadow = true; G.add(panel);
  for (const [x, y, w, h] of [[0, Y0 + BH + .02, BW + .08, .04], [0, Y0 - .02, BW + .08, .04], [-BW / 2 - .02, Y0 + BH / 2, .04, BH + .08], [BW / 2 + .02, Y0 + BH / 2, .04, BH + .08]]) rbox(w, h, .05, alu, x, y - h / 2, 0, .01, G);
  for (const s of [-1, 1]) { rbox(.05, Y0, .05, alu, s * (BW / 2 - .1), 0, 0, .01, G); rbox(.06, .04, .6, alu, s * (BW / 2 - .1), .06, 0, .01, G); for (const z of [-.28, .28]) cyl(.035, .035, .05, dark, s * (BW / 2 - .1), 0, z, 12, G); }
  rbox(BW - .1, .03, .1, alu, 0, Y0 - .06, .06, .006, G);
  for (let i = 0; i < 3; i++) cyl(.012, .012, .13, mat(['#c8352b', '#2f5fa8', '#1d1c1f'][i], .5), -.4 + i * .06, Y0 - .03, .07, 8, G).rotation.z = Math.PI / 2;
  // header strip (always)
  const head = new THREE.Mesh(new THREE.PlaneGeometry(1.0, .13), new THREE.MeshStandardMaterial({ map: cardTex(1.0, .13, (g, W, H) => { g.fillStyle = '#24538f'; g.fillRect(0, 0, W, H); center(g, T.head, H * .68, W, 64, '#f4efe2', 800, 'Georgia, serif'); }, '#24538f'), roughness: .8 }));
  head.position.set(0, Y0 + BH - .1, .018); G.add(head);
  const items = [];
  const card = (tex, w, h, x, y, rot, t0, pinCol = '#c8352b') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 6, 6), new THREE.MeshStandardMaterial({ map: tex, roughness: .85 }));
    { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / w + .5) * 3.1) * .004); m.geometry.computeVertexNormals(); }
    m.position.set(x, Y0 + y, .02); m.rotation.z = rot; m.castShadow = true; m.receiveShadow = true; G.add(m);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(.016, 12, 8), mat(pinCol, .4)); pin.position.set(x, Y0 + y + h / 2 - .03, .034); G.add(pin);
    const it = { m, pin, wave: t0, x, y, w, h }; items.push(it); return it; };
  // ── wave 1: person card on top (0.9 × 0.6), money card below (1.0 × 0.6); 0.12 m of free cork between them for the thread ─
  const exec = card(cardTex(.9, .6, (g, W, H) => { g.fillStyle = '#d9d3c5'; g.fillRect(40, 40, W * .42, H - 80);
      g.fillStyle = '#3a3634'; const cx = 40 + W * .21; g.beginPath(); g.arc(cx, H * .36, 62, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(cx - 130, H - 40); g.quadraticCurveTo(cx - 122, H * .56, cx, H * .55); g.quadraticCurveTo(cx + 122, H * .56, cx + 130, H - 40); g.closePath(); g.fill();
      const x0 = W * .5; g.fillStyle = '#1d1b19'; fit(g, T.person, W * .46, 92); g.fillText(T.person, x0, H * .36);
      g.fillStyle = '#5a554d'; fit(g, T.role, W * .46, 40, 700); g.fillText(T.role, x0, H * .52); g.fillStyle = '#c8352b'; fit(g, T.note, W * .46, 40, 800); g.fillText(T.note, x0, H * .68); }),
    .9, .6, 0, 1.08, .012, 1);
  const money = card(cardTex(1.0, .6, (g, W, H) => { g.fillStyle = '#1d1b19'; fit(g, T.verb, W * .9, 52, 800); g.fillText(T.verb, 44, 74);
      g.fillStyle = '#2f6d3a'; g.font = F(900, 150); g.fillText(T.amount, 40, 236); const w48 = g.measureText(T.amount).width; g.fillStyle = '#1d1b19'; g.font = F(900, 66); g.fillText(T.unit, 60 + w48, 226);
      g.fillStyle = '#1d1b19'; fit(g, T.what, W * .55, 56, 800); g.fillText(T.what, 44, 318);
      for (let i = 0; i < 6; i++) { const h = 50 + i * 34; g.fillStyle = i === 5 ? '#3f9a4f' : '#a9c97a'; g.fillRect(W * .62 + i * 52, H - 60 - h, 38, h); } g.fillStyle = '#5a554d'; g.font = F(600, 30); g.fillText(T.source, 44, H - 36); }),
    1.0, .6, 0, .37, -.01, 1, '#2f5fa8');
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.2, .008, 6, 48), mat('#c8352b', .5)); ring.position.set(-.29, Y0 + .48, .04); ring.scale.set(1.15, .55, 1); G.add(ring);   // marker ring around the amount
  // ── wave 2: a dark red card on top (0.9 × 0.5), two clippings (0.58 × 0.6) side by side below ─
  const vp = card(cardTex(.9, .5, (g, W, H) => { g.fillStyle = '#3a1210'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ff4b3e'; g.lineWidth = 10; g.strokeRect(W * .08, 44, W * .3, H - 88);
      g.fillStyle = '#fff'; g.font = F(900, 110); g.textAlign = 'center'; g.fillText(T.badge, W * .23, H * .62); g.textAlign = 'left';
      const x0 = W * .44; g.fillStyle = '#fff'; fit(g, T.title2, W * .52, 64); g.fillText(T.title2, x0, H * .42); g.fillStyle = '#ff9a8f'; fit(g, T.line2, W * .52, 48, 800); g.fillText(T.line2, x0, H * .66); }, '#3a1210'),
    .9, .5, 0, 1.12, .01, 2);
  const clip = (lines, year) => cardTex(.58, .6, (g, W, H) => { g.fillStyle = '#ebe3cf'; g.fillRect(0, 0, W, H); g.fillStyle = '#5a554d'; g.font = F(700, 30); g.fillText(year, 30, 52);
    g.fillStyle = '#1d1b19'; lines.forEach((l, i) => { fit(g, l, W - 60, 50, 900, 'Georgia, serif'); g.fillText(l, 30, 118 + i * 58); });
    g.fillStyle = '#a49d90'; for (let i = 0; i < 5; i++) g.fillRect(30, 118 + lines.length * 58 + 10 + i * 24, (W - 60) * (i % 3 === 2 ? .6 : 1), 9); }, '#ebe3cf');
  const c1 = card(clip(T.clip1, T.date1), .58, .6, -.315, .37, -.02, 2);
  const c2 = card(clip(T.clip2, T.date2), .58, .6, .315, .37, .02, 2);
  // ── red threads (pin to pin); each stretches with its progress value ─
  const threads = [];
  const thread = (a, b, key, from = null, lag = 0) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(.004, .004, 1, 6), mat('#c8352b', .55)); G.add(m); threads.push({ a, b, key, lag, m, from }); };
  thread(exec, money, 'thread', { x: 0, y: exec.y - exec.h / 2 + .02 });   // from the bottom edge of the person card to the pin of the money card
  thread(vp, c1, 'threads2', { x: -.2, y: vp.y - vp.h / 2 + .02 }, 0); thread(vp, c2, 'threads2', { x: .2, y: vp.y - vp.h / 2 + .02 }, .3);
  const A = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), N = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
  G.updateMatrixWorld(true);
  return { group: G, center: G.localToWorld(new THREE.Vector3(0, Y0 + BH / 2, 0)), normal: N,
    spots: { editor: { pos: G.localToWorld(new THREE.Vector3(.95, 0, .55)), yaw }, reporter: { pos: G.localToWorld(new THREE.Vector3(-1.05, 0, .9)), yaw } },
    // set({ wave, thread, ring, threads2 }): wave 1 | 2 = which cards are pinned; thread / threads2 0…1 = the red threads of wave 1 / 2 stretch; ring 0…1 = the marker ring is drawn
    set(v = {}) { Object.assign(st, v); },
    update(t) {
      for (const it of items) { const v = it.wave === st.wave; it.m.visible = it.pin.visible = v; }
      for (const th of threads) { const k = clamp((st[th.key] - th.lag) / (1 - th.lag)); th.m.visible = k > 0 && th.a.m.visible && th.b.m.visible; if (!th.m.visible) continue;
        A.set(th.from.x, Y0 + th.from.y, .036); B.copy(th.b.pin.position); B.lerpVectors(A, B, k); const d = A.distanceTo(B) || 1e-4; th.m.position.lerpVectors(A, B, .5); th.m.scale.set(1, d, 1); th.m.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize()); }
      const rk = clamp(st.ring); ring.visible = rk > 0 && st.wave === 1; ring.rotation.z = rk * Math.PI * 2;
    } };
}

// ── demo: the board at its place in the newsroom (sets/news.js, interior alone at its far origin), 4 views; ?wave=2 shows the second wave ─
export async function demo(ctx) {
  const Q = ctx.Q, news = await import('../sets/news.js'), stn = 'news_day';
  ctx.setState(stn, false, true);
  const sk = await ctx.optional('world/skies'); let sky;
  if (sk && sk.build) sky = await sk.build(ctx, { preset: news.NEWS_SKY[stn] }); else { sky = await (await ctx.optional('world/sky_simple')).build(ctx); sky.set(news.NEWS_SKY_SIMPLE[stn]); }
  sky.bake(stn, ctx.L.STATES[stn].env); ctx.setState(stn, true, true);
  const N = await news.build(ctx, { street: false, state: { wallPage: 1 } });
  // original place: beside the meeting room, facing west-north-west
  const api = await build(ctx, { origin: N.toWorld(13.15, 7, 42.15).toArray(), rot: N.rot + Math.atan2(-.9, -.42), state: { wave: +(Q.get('wave') || 1) } });
  window.SET = api;
  // views: [distance in front, eye height, sideways offset, look height, fov] from the floor point of the board
  const f = api.group.position, n = api.normal, V = [[3.4, 1.7, 0, 1.4, 42], [2.3, 1.6, .7, 1.4, 44], [1.3, 1.15, .15, .95, 40], [2.8, 1.75, -1.0, 1.35, 46]];
  return { dur: V.length, update(t) {
    const [d, h, side, ly, fov] = V[Math.max(0, Math.min(3, Math.floor(t + 1e-6)))], sx = -n.z, zParam = n.x;
    ctx.setShadowCenter(f.x, f.z); ctx.setCam([f.x + n.x * d + sx * side, f.y + h, f.z + n.z * d + zParam * side], [f.x + sx * side * .15, f.y + ly, f.z + zParam * side * .15], fov); N.update(t); api.update(t);
  } };
}
