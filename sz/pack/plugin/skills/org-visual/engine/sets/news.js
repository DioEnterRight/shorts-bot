// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/news.js: a NEWSPAPER BLOCK: city street with street furniture and cars, a park, neighbour houses, the newspaper building (facade, roof sign, fake upper
// floors), the PRESS HALL on its ground floor (rotary press, paper web, folder, conveyor with copies, inspection desk with the headline sheet) and the NEWSROOM
// on its first floor (desk clusters, wall of front pages, meeting room behind frosted glass with a silhouette, red alarm light). Parts: sets/news_kit.js (layout,
// light states, kit), news_tex.js (front pages and canvases), news_street.js, news_bldg.js, news_press.js, news_room.js.
// Units: metres, Y up. Local layout (see news_kit.js): street along X at z 12…32, building x −26…26, z 32…56; press hall y 0…7, newsroom y 7…11.
// build(ctx, o) → { group, cams, spots, pages, cars, origin, rot, toWorld(x, y, z), set(state), update(t) }
//   o.origin [x, y, z] (default [0, 0, 0]; with o.street === false the interiors stand alone at NEWS_IN_ORIGIN [0, 0, −5000]), o.rot (Y rotation, rad)
//   o.street / o.press / o.room (default true; the building itself is always built), o.northRow (default true: houses on the lot facing the building)
//   o.paper ('THE DAILY LEDGER', fictional: masthead, roof sign, van, kiosks, wall letters), o.front1 / o.front2 (front pages: { head, deck, kicker, sub, caption,
//   date, photo: 'silhouette' | 'building' }, neutral defaults in news_tex.js), o.wallHeads (12 headlines on the newsroom wall), o.tape (red label on the frosted
//   glass, 'CONFIDENTIAL'), o.tv (TV crawl line), o.symbol (stock symbol on a screen, 'ABC'), o.clocks ([[city, hour offset], …]), o.clockTime (s of the day, 22:08:14),
//   o.state (initial set() values)
//   cams: { name: [x, y, z, tx, ty, tz, fov] } in world coordinates: street, fly (toward the big press-hall window), facade (high, roof sign), kiosk, north
//   (from the south sidewalk to the park), pressWide, pressHeadline, pressTowers, pressStacker, newsroomWide, frosted, headlineWall, desks.
//   spots: places for characters { pos (world), yaw }; pages: resting front pages { pos, normal, up, w, h } (front1, front2 on the desk, front2wall).
//   set({ headline, second, wallPage, alarm, edition }): headline / second 0…1 = front page 1 / 2 slides onto the inspection desk (0 hidden, 1 resting),
//   wallPage 0…1 = front page 2 pinned on the newsroom wall, alarm 0…1 = red light over the meeting room, edition 1 | 2 = front page of the copies on the conveyor.
//   update(t): cars drive, cylinders, reels and the paper web turn, LEDs blink, fans turn, clocks tick (pure functions of t in s).
// Light: states news_day (default), news_eve, news_night (news_kit.js). Exteriors ctx.setState(st), interiors ctx.setState(st, true); both take the
//   sky light of the state (the approved look of the press hall and newsroom has the blue of the day sky in carpet and glass). Sky: B/world/skies.js (or the pack's world/sky_simple.js preset NEWS_SKY[st]) baked as the state's sky light. Shadow: per view
//   ctx.setShadowCenter(x, z) near the action (100 m window).
// Example: const news = await build(ctx, { paper: 'THE MORNING HERALD', front1: { head: 'CITY NEWS' } }); ctx.setState('news_day'); news.set({ headline: 1 }); news.update(t);
// Demo: ?m=sets/news&part=street|press|room (4 views each), ?st=, ?view=, ?cards=1, ?alarm=1, ?street=1.
import * as THREE from 'three';
import { V, M, C, Soup, makeTextures, makeAtlas, patchEm, fitText, greek, blob, NPOOL, clamp, sst, E, CH, PLANE, cyl, bbox, STREET, NEWS, PRESS, NEWSROOM, ANCH, NEWS_PAL } from './news_kit.js';
import { loadFonts, drawFront, FRONT1, FRONT2, WALL_HEADS, NEWSPAPER, tapeTex, canvas, ctex, webPrint } from './news_tex.js';
import { buildStreet } from './news_street.js';
import { buildNews, BAYS } from './news_bldg.js';
import { buildPress } from './news_press.js';
import { buildRoom } from './news_room.js';

// ── labels and screens (atlas) ──────────────────────────────────────────────
function makeLabels(K) {
  const A = K.atlas, Sc = K.scr, PAL = K.PAL, cache = new Map(), PW = K.paper.split(' '), P1 = PW.length > 1 ? PW.slice(0, -1).join(' ') : '', P2 = PW[PW.length - 1];
  const once = (key, f) => { if (!cache.has(key)) cache.set(key, f()); return cache.get(key); };
  const txt = (g, s, x, y, maxW, size, font = 'CapFont', weight = '800', col = '#fff', align = 'center') => { g.fillStyle = col; g.textBaseline = 'middle'; fitText(g, s, x, y, maxW, size, font, weight, align); };
  K.shopSign = (name, col) => once('shop' + name, () => A.add(512, 64, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.15)'; g.fillRect(0, 4, w, 2); txt(g, name, w / 2, h / 2 + 2, w - 40, 40, 'CapFont', '800', '#f6efe0'); }));
  K.plateUV = A.add(192, 64, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2a2e'; g.lineWidth = 4; g.strokeRect(3, 3, w - 6, h - 6); txt(g, '7KD·214', w / 2, h / 2 + 3, w - 24, 38, 'CapFont', '700', '#1d2a50'); });
  K.vanLivery = A.add(680, 200, (g, w, h) => { g.fillStyle = '#f0ede6'; g.fillRect(0, 0, w, h); g.fillStyle = '#24538f'; g.fillRect(0, h * .68, w, h * .12); txt(g, K.paper, w / 2, h * .32, w - 60, 78, 'Georgia', 'bold', '#1d1b19'); txt(g, 'DELIVERING THE TRUTH SINCE 1921', w / 2, h * .9, w - 120, 24, 'CapFont', '700', '#24538f'); });
  K.streetSign = A.add(320, 64, (g, w, h) => { g.fillStyle = '#1f6a3c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(5, 5, w - 10, h - 10); txt(g, 'PRINTERS ROW', w / 2, h / 2 + 2, w - 30, 36, 'CapFont', '700'); });
  K.boxFront = A.add(256, 300, (g, w, h) => { g.save(); g.scale(w / 1400, h / 1640); drawFront(g, 1400, 2100, K.front1, K.rng(7)); g.restore(); });
  K.bundleTop = K.boxFront;
  K.boxHead = A.add(384, 68, (g, w, h) => { g.fillStyle = '#24538f'; g.fillRect(0, 0, w, h); txt(g, K.paper, w / 2, h / 2 + 2, w - 26, 40, 'Georgia', 'bold', '#f6f1e4'); });
  K.poster = A.add(300, 492, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#24538f'); gr.addColorStop(1, '#162f55'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w * .5, h * .42); g.rotate(-.12); g.fillStyle = '#f1ece0'; g.fillRect(-90, -120, 180, 240); g.fillStyle = '#1d1b19'; g.fillRect(-75, -105, 150, 18); for (let i = 0; i < 9; i++) g.fillRect(-75, -70 + i * 18, 150 * (i % 3 === 2 ? .6 : 1), 7); g.restore();
    txt(g, P1, w / 2, h * .76, w - 40, 40, 'Georgia', 'bold', '#f6f1e4'); txt(g, P2, w / 2, h * .84, w - 40, 52, 'Georgia', 'bold', '#f6f1e4'); txt(g, 'THE STORY BEHIND THE STORY', w / 2, h * .93, w - 30, 17, 'CapFont', '700', '#efc12c'); });
  K.busSign = A.add(160, 200, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#24538f'; g.fillRect(0, 0, w, 64); txt(g, 'BUS', w / 2, 34, w - 20, 40, 'CapFont', '800'); txt(g, '14 · 22', w / 2, 120, w - 20, 50, 'CapFont', '800', '#1d2a50'); txt(g, 'PRINTERS ROW', w / 2, 170, w - 20, 20, 'CapFont', '700', '#1d2a50'); });
  K.goldLetters = A.add(340, 100, (g, w, h) => { g.fillStyle = '#1c2630'; g.fillRect(0, 0, w, h); txt(g, K.paper, w / 2, h / 2 + 2, w - 30, 46, 'Georgia', 'bold', '#d9b25a'); });
  K.canopySign = A.add(820, 52, (g, w, h) => { g.fillStyle = '#3b332c'; g.fillRect(0, 0, w, h); txt(g, PW.join('  '), w / 2, h / 2 + 2, w - 40, 38, 'Georgia', 'bold', '#e9d7a6'); });
  K.dockSign = A.add(512, 68, (g, w, h) => { g.fillStyle = '#2b3f36'; g.fillRect(0, 0, w, h); txt(g, 'DELIVERIES · LOADING DOCK', w / 2, h / 2 + 2, w - 30, 34, 'CapFont', '800', '#f3efe6'); });
  K.unitPlate = n => once('unit' + n, () => A.add(320, 42, (g, w, h) => { g.fillStyle = '#1d2228'; g.fillRect(0, 0, w, h); txt(g, 'PRINTING UNIT ' + n, w / 2, h / 2 + 2, w - 20, 28, 'CapFont', '800', '#f2c230'); }));
  K.danger = A.add(140, 100, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1d1d20'; g.fillRect(0, 0, w, 30); txt(g, 'DANGER', w / 2, 16, w - 10, 22, 'CapFont', '900', '#f2c230'); txt(g, 'MOVING', w / 2, 55, w - 16, 22, 'CapFont', '900', '#1d1d20'); txt(g, 'PARTS', w / 2, 80, w - 16, 22, 'CapFont', '900', '#1d1d20'); });
  K.reelLabel = A.add(120, 80, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); txt(g, 'NEWSPRINT 45g', w / 2, 16, w - 10, 14, 'CapFont', '700', '#222'); for (let i = 0, x = 12; x < w - 12; i++) { const ww = 1 + (i * 7 % 3); if (i % 2 === 0) { g.fillStyle = '#111'; g.fillRect(x, 32, ww, 36); } x += ww + 1; } });
  K.folderPlate = A.add(420, 56, (g, w, h) => { g.fillStyle = '#c9ccd0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#555'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); txt(g, 'ROTARY PRESS · FOLDER F2', w / 2, h / 2 + 2, w - 30, 28, 'CapFont', '800', '#26323c'); });
  K.ledgerPaint = A.add(480, 100, (g, w, h) => { g.fillStyle = '#2e6a86'; g.fillRect(0, 0, w, h); txt(g, K.paper, w / 2, h / 2 + 3, w - 30, 58, 'Georgia', 'bold', '#f3efe6'); });
  K.wallLedger = A.add(1400, 140, (g, w, h) => { g.fillStyle = '#e4ddcd'; g.fillRect(0, 0, w, h); txt(g, K.paper + '  ·  PRESS HALL 2', w / 2, h / 2 + 4, w - 40, 96, 'Georgia', 'bold', '#2b4a3c'); });
  K.accidentBoard = A.add(320, 200, (g, w, h) => { g.fillStyle = '#1f5a3a'; g.fillRect(0, 0, w, h); txt(g, 'SAFETY FIRST', w / 2, 30, w - 20, 30, 'CapFont', '900', '#f2c230'); g.fillStyle = '#f4f2ec'; g.fillRect(90, 58, 140, 80); txt(g, '128', w / 2, 100, 120, 64, 'CapFont', '900', '#1d1d20'); txt(g, 'DAYS WITHOUT AN ACCIDENT', w / 2, 170, w - 20, 20, 'CapFont', '800'); });
  K.earSign = A.add(100, 140, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6fd0'; g.beginPath(); g.arc(w / 2, 50, 40, 0, 7); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, 50, 20, Math.PI, 0); g.stroke(); g.fillStyle = '#fff'; g.fillRect(w / 2 - 27, 48, 12, 22); g.fillRect(w / 2 + 15, 48, 12, 22); txt(g, 'EAR PROTECTION', w / 2, 108, w - 8, 12, 'CapFont', '900', '#1f6fd0'); txt(g, 'REQUIRED', w / 2, 126, w - 8, 12, 'CapFont', '900', '#1f6fd0'); });
  K.noSmoke = A.add(100, 100, (g, w, h) => { g.fillStyle = '#f4f2ec'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; g.fillRect(22, 46, 50, 9); g.strokeStyle = '#d6332b'; g.lineWidth = 9; g.beginPath(); g.arc(w / 2, h / 2, 38, 0, 7); g.stroke(); g.beginPath(); g.moveTo(24, 24); g.lineTo(76, 76); g.stroke(); });
  K.exitSign = A.add(150, 56, (g, w, h) => { g.fillStyle = '#138a3f'; g.fillRect(0, 0, w, h); txt(g, 'EXIT', w / 2 + 14, h / 2 + 2, 80, 34, 'CapFont', '900'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(18, h / 2); g.lineTo(34, h / 2 - 12); g.lineTo(34, h / 2 + 12); g.fill(); });
  K.wallHeader = A.add(900, 60, (g, w, h) => { g.fillStyle = '#ebe6dc'; g.fillRect(0, 0, w, h); txt(g, 'OUR FRONT PAGES · 2026', w / 2, h / 2 + 2, w - 40, 40, 'Georgia', 'bold', '#2b2d31'); });
  K.roomSign = A.add(200, 40, (g, w, h) => { g.fillStyle = '#3a3d42'; g.fillRect(0, 0, w, h); txt(g, 'MEETING ROOM B', w / 2, h / 2 + 2, w - 16, 22, 'CapFont', '700', '#f3efe6'); });
  K.tape = A.add(512, 96, (g, w, h) => g.drawImage(tapeTex(K.opt.tape || 'CONFIDENTIAL'), 0, 0, w, h));
  K.cityLabel = c => once('city' + c, () => A.add(180, 28, (g, w, h) => { g.fillStyle = '#ebe6dc'; g.fillRect(0, 0, w, h); txt(g, c, w / 2, h / 2 + 1, w - 10, 20, 'CapFont', '800', '#2b2d31'); }));
  K.whiteboard = A.add(500, 236, (g, w, h) => { g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    g.strokeStyle = '#2350a0'; g.lineWidth = 3; g.beginPath(); g.moveTo(30, 150); g.lineTo(470, 150); g.stroke(); for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(50 + i * 80, 140); g.lineTo(50 + i * 80, 160); g.stroke(); }
    txt(g, 'SOURCES?', 110, 40, 200, 34, 'Georgia', 'italic bold', '#c8302a'); txt(g, 'TIMELINE', 360, 40, 200, 30, 'Georgia', 'italic bold', '#2350a0'); g.strokeStyle = '#c8302a'; g.beginPath(); g.ellipse(110, 40, 95, 26, 0, 0, 7); g.stroke();
    for (const [x, y, c] of [[60, 190, '#f7d04a'], [150, 196, '#9fd6f2'], [380, 85, '#f7d04a'], [440, 192, '#f2a0b8']]) { g.fillStyle = c; g.fillRect(x - 22, y - 22, 44, 44); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x - 14, y - 8, 28, 3); g.fillRect(x - 14, y, 22, 3); }
    g.strokeStyle = '#333'; g.lineWidth = 2; g.beginPath(); g.moveTo(210, 80); g.quadraticCurveTo(260, 60, 300, 95); g.stroke(); });
  // screens (atlas for screenMaterial: exact colours, they glow)
  const ui = (g, w, h, R) => { g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3440'; g.fillRect(0, 0, w, 18); g.fillStyle = '#dfe5ea'; g.fillRect(0, 18, 70, h - 18); };
  K.deskScreen = i => once('scr' + i, () => Sc.add(256, 148, (g, w, h) => { const R = K.rng(900 + i);
    if (i < 6) { ui(g, w, h, R); if (i % 3 === 0) { g.fillStyle = '#1d1b19'; g.font = 'bold 15px Georgia'; g.textAlign = 'left'; g.fillText(['City budget vote', 'Board weighs plan', 'Harbor traffic'][i % 3], 80, 40); greek(g, R, 80, 52, 160, 90, 8, 'rgba(60,60,60,.7)'); }
      else if (i % 3 === 1) { for (let k = 0; k < 6; k++) { g.fillStyle = k === 1 ? '#cfe3ff' : '#fff'; g.fillRect(74, 24 + k * 20, 176, 18); g.fillStyle = '#666'; g.fillRect(80, 30 + k * 20, 60 + R() * 60, 5); g.fillRect(200, 30 + k * 20, 30, 5); } }
      else { g.fillStyle = '#fff'; g.fillRect(74, 24, 176, 118); g.strokeStyle = '#d6332b'; g.lineWidth = 3; g.beginPath(); for (let k = 0; k <= 20; k++) g.lineTo(80 + k * 8, 50 + k * k * .17 + R() * 6); g.stroke(); } }
    else if (i === 6) { g.fillStyle = '#16202a'; g.fillRect(0, 0, w, h); txt(g, 'BOARD SESSION', w / 2, h / 2, w - 40, 22, 'CapFont', '800', '#9fb3c8'); }
    else if (i === 7) { g.fillStyle = '#123a6a'; g.fillRect(0, 0, w, h); g.fillStyle = '#d6332b'; g.fillRect(0, h - 44, w, 26); txt(g, 'BREAKING NEWS', 70, h - 31, 120, 15, 'CapFont', '900', '#fff'); g.fillStyle = '#fff'; g.fillRect(0, h - 18, w, 18); txt(g, K.opt.tv || 'CITY COUNCIL IN LATE SESSION', w / 2, h - 9, w - 10, 11, 'CapFont', '800', '#123a6a'); g.fillStyle = '#2a4a7a'; g.fillRect(20, 20, 100, 60); g.fillStyle = '#1d2a3a'; g.beginPath(); g.arc(70, 52, 14, 0, 7); g.fill(); g.fillRect(48, 64, 44, 16); }
    else { g.fillStyle = '#0f1216'; g.fillRect(0, 0, w, h); txt(g, K.opt.symbol || 'ABC', 50, 18, 80, 16, 'CapFont', '800', PAL.accent); txt(g, '−13.0 %', 200, 18, 90, 16, 'CapFont', '800', '#ff5a4a'); g.strokeStyle = '#ff5a4a'; g.lineWidth = 2.5; g.beginPath(); for (let k = 0; k <= 24; k++) g.lineTo(10 + k * 10, 45 + (k > 12 ? (k - 12) * 6 : 0) + R() * 8); g.stroke(); } }));
  K.pressScreen = i => once('ps' + i, () => Sc.add(256, 154, (g, w, h) => { const R = K.rng(950 + i); g.fillStyle = '#121a22'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f6fd0'; g.fillRect(0, 0, w, 16); txt(g, ['UNIT 1–3 · INK ZONES', 'WEB TENSION', 'PRESS SPEED'][i], w / 2, 9, w - 10, 11, 'CapFont', '800', '#fff');
    if (i === 0) for (let c = 0; c < 4; c++) for (let z = 0; z < 16; z++) { g.fillStyle = ['#1b95d2', '#d2287a', '#efc12c', '#cfd3d6'][c]; const hh = 10 + R() * 18; g.fillRect(10 + z * 15, 30 + c * 30 + (28 - hh), 11, hh); }
    else if (i === 1) { g.strokeStyle = '#3fbf6a'; g.lineWidth = 2; g.beginPath(); for (let k = 0; k < 24; k++) g.lineTo(10 + k * 10, 80 + Math.sin(k * .8) * 14 + R() * 6); g.stroke(); txt(g, '412 N', w / 2, 132, 100, 22, 'CapFont', '800', '#3fbf6a'); }
    else { txt(g, '42,000', w / 2, 70, w - 30, 48, 'CapFont', '900', '#f2c230'); txt(g, 'COPIES / HOUR', w / 2, 112, w - 40, 16, 'CapFont', '700', '#9fb3c8'); g.fillStyle = '#3fbf6a'; g.fillRect(20, 130, 216 * .82, 10); } }));
  // clocks: face (label) + hands (turn with t); off = offset in hours
  K.clockFace = A.add(160, 160, (g, w, h) => { g.fillStyle = '#f7f5ef'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 2, 0, 7); g.fill(); g.strokeStyle = '#26282c'; g.lineWidth = 7; g.stroke(); g.fillStyle = '#26282c'; for (let k = 0; k < 12; k++) { g.save(); g.translate(w / 2, h / 2); g.rotate(k * Math.PI / 6); g.fillRect(-2, -w / 2 + 9, 4, k % 3 ? 9 : 15); g.restore(); } });
  K.clock = (pos, yaw, r, off = 0) => {
    const g = new THREE.Group(); g.position.copy(pos); g.rotation.y = yaw; K.add(g);
    const face = new THREE.Mesh(PLANE, K.mat.labelsIn); face.scale.set(2 * r, 2 * r, 1); face.position.z = .01; g.add(face);
    const uv = PLANE.attributes.uv, fr = K.clockFace, geo = PLANE.clone(), u2 = geo.attributes.uv; for (let i = 0; i < u2.count; i++) u2.setXY(i, fr[0] + uv.getX(i) * (fr[2] - fr[0]), fr[1] + uv.getY(i) * (fr[3] - fr[1]));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(new Array(geo.attributes.position.count * 3).fill(1), 3)); face.geometry = geo;
    const rim = new THREE.Mesh(cyl(r * 1.06, .05, 32, .01), K.mat.satinIn); rim.rotation.x = Math.PI / 2; g.add(rim);
    const hand = (len, w, col, z) => { const h = new THREE.Group(), m = new THREE.Mesh(bbox(w, len, .008, .002), new THREE.MeshStandardMaterial({ color: col, roughness: .6 })); m.position.y = len * .4; h.add(m); h.position.z = z; g.add(h); return h; };
    const hh = hand(r * .55, r * .08, '#26282c', .03), mm = hand(r * .8, r * .06, '#26282c', .035), ss = hand(r * .85, r * .025, '#d6332b', .04);
    return t => { const sec = (K.opt.clockTime ?? 22 * 3600 + 8 * 60 + 14) + off * 3600 + t; ss.rotation.z = -Math.floor(sec) / 60 * Math.PI * 2; mm.rotation.z = -sec / 3600 * Math.PI * 2; hh.rotation.z = -sec / 43200 * Math.PI * 2; };
  };
}

// interior-only builds (o.street === false) stand here unless o.origin says otherwise: far from every other set
export const NEWS_IN_ORIGIN = [0, 0, -5000];
// light state → sky preset of world/skies.js (city family); NEWS_SKY_SIMPLE = fallback presets of the pack's world/sky_simple.js when skies.js is missing
export const NEWS_SKY = { news_day: 'city_day', news_eve: 'city_evening', news_night: 'city_night' };
export const NEWS_SKY_SIMPLE = { news_day: 'mid', news_eve: 'dawn', news_night: 'night' };

export async function build(ctx, o = {}) {
  await loadFonts();
  const U = ctx.U, PAL = NEWS_PAL, paper = String(o.paper || 'THE DAILY LEDGER').toUpperCase();
  NEWSPAPER.name = paper;
  const opt = { street: o.street !== false, press: o.press !== false, room: o.room !== false, northRow: o.northRow, tape: o.tape, tv: o.tv, symbol: o.symbol, clocks: o.clocks, clockTime: o.clockTime };
  const origin = o.origin || (opt.street ? [0, 0, 0] : NEWS_IN_ORIGIN), rot = o.rot || 0;
  const K = { ctx, L: { STREET, NEWS, PRESS, NEWSROOM, P: ANCH }, PAL, opt, paper, front1: { ...FRONT1, ...(o.front1 || {}) }, front2: { ...FRONT2, ...(o.front2 || {}) }, wallHeads: o.wallHeads || WALL_HEADS,
    rng: s => ctx.util.rng(s), anim: [], pools: [], web: [], webQuads: [], BAYS, blob,
    state: { headline: 0, second: 0, wallPage: 0, alarm: 0, edition: 1, ...(o.state || {}) },
    uK: { value: new THREE.Vector4() }, uIn: { value: new THREE.Vector3() }, uEnvIn: { value: new THREE.Vector3(.3, .29, .27) }, uPool: { value: Array.from({ length: NPOOL }, () => new THREE.Vector4()) }, uPoolC: { value: new THREE.Vector3(1.0, .74, .44).multiplyScalar(.85) },
    group: new THREE.Group() };
  K.group.name = 'news'; K.group.position.set(...origin); K.group.rotation.y = rot; ctx.scene.add(K.group); K.group.updateMatrixWorld(true); K.add = o => { K.group.add(o); return o; };
  // materials
  const T = makeTextures(PAL);
  K.atlas = makeAtlas(2048, 2048); K.scr = makeAtlas(1024, 1024);
  const labelTex = K.atlas.tex(), scrTex = K.scr.tex();
  const std = (o, key, inn = false, pools = false) => patchEm(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, metalness: 0, ...o }), U, K, key, inn, pools);
  const tm = (t, o) => ({ map: t.map, normalMap: t.normalMap, normalScale: new THREE.Vector2(o, o) });
  K.mat = {
    plain: std({}, 'plain'), satin: std({ roughness: .55, metalness: .12 }, 'satin'), steel: std({ roughness: .42, metalness: .55 }, 'steel'), steelV: std({ roughness: .4, metalness: .6 }, 'steelV'),
    brick: std({ ...tm(T.brick, 1), roughness: .9 }, 'brick'), stone: std({ ...tm(T.stone, 1), roughness: .85 }, 'stone', false, true),
    asphalt: std({ ...tm(T.asphalt, .8), roughness: .92 }, 'asphalt', false, true), paving: std({ ...tm(T.paving, 1), roughness: .88 }, 'paving', false, true),
    grass: std({ ...tm(T.grass, 1), roughness: .95 }, 'grass', false, true), plaster: std({ ...tm(T.plaster, .6), roughness: .9 }, 'plaster'),
    winGlass: std({ roughness: .25, metalness: .3 }, 'winglass'), foliage: std({ roughness: .85 }, 'foliage'),
    plainIn: std({}, 'plainIn', true), satinIn: std({ roughness: .55, metalness: .12 }, 'satinIn', true), steelIn: std({ roughness: .42, metalness: .55 }, 'steelIn', true),
    floor: std({ ...tm(T.floor, .8), roughness: .62 }, 'floor', true), carpet: std({ ...tm(T.carpet, 1), roughness: .95 }, 'carpet', true),
    woodIn: std({ ...tm(T.wood, .5), roughness: .6 }, 'woodIn', true), plasterIn: std({ ...tm(T.plaster, .9), roughness: .9 }, 'plasterIn', true), ceil: std({ ...tm(T.ceil, .7), roughness: .9 }, 'ceil', true),
    labels: std({ map: labelTex, roughness: .7 }, 'labels'), labelsIn: std({ map: labelTex, roughness: .7 }, 'labelsIn', true),
    screens: ctx.screenMaterial(scrTex, { gain: 1.0 }),
    glass: ctx.keepAlpha(new THREE.MeshStandardMaterial({ color: PAL.glass, transparent: true, opacity: .16, roughness: .08, metalness: .15, depthWrite: false })),
    paint: patchEm(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .45, metalness: .05, clearcoat: .5, clearcoatRoughness: .32 }), U, K, 'paint'),
    carGlass: new THREE.MeshStandardMaterial({ color: '#2a3a46', roughness: .18, metalness: .35 }), rubber: new THREE.MeshStandardMaterial({ color: '#232326', roughness: .85 }),
  };
  // foliage sways gently in the wind (vertices, pure function of U.time)
  { const f = K.mat.foliage, prev = f.onBeforeCompile; f.onBeforeCompile = (s, r) => { prev.call(f, s, r); s.uniforms.uTime = U.time; s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tfloat sw = sin(uTime * 1.3 + position.x * .35 + position.z * .27) * .5 + sin(uTime * 2.1 + position.z * .6) * .25; transformed.xz += sw * .045 * clamp(position.y * .25 - .3, 0., 1.) * vec2(1., .6);'); }; f.customProgramCacheKey = () => 'newsFoliage'; }
  const tiles = { brick: .9, stone: 2.4, asphalt: 2, paving: 3, grass: 2, plaster: 3, floor: 4, carpet: 1, woodIn: 1, plasterIn: 3, ceil: 1.2 };
  K.S = {}; for (const k of ['plain', 'satin', 'steel', 'brick', 'stone', 'asphalt', 'paving', 'grass', 'plaster', 'winGlass', 'foliage', 'plainIn', 'satinIn', 'steelIn', 'floor', 'carpet', 'woodIn', 'plasterIn', 'labels', 'labelsIn', 'screens', 'glass', 'ceil']) K.S[k] = new Soup(tiles[k] || 0);
  makeLabels(K);
  K.webTex = ctex(webPrint(K.rng(77)), { repeat: true }); K.webTex.repeat.set(1, 1);
  // build the parts (the building is always there: it holds the floors and walls of both interiors)
  const NONE = { spots: {}, pages: {} };
  const street = opt.street ? buildStreet(K) : { cars: [] }, _ = buildNews(K), press = opt.press ? buildPress(K) : NONE, room = opt.room ? buildRoom(K) : NONE;
  // built alone (no street): plain ground around the building, so its windows do not look into the void
  if (!opt.street) K.S.paving.box(0, -.08, 20, 2400, .08, 2400, C('#9a968e'), 0);
  // finish: soups → meshes
  const noCast = new Set(['labels', 'labelsIn', 'screens', 'glass', 'winGlass', 'carpet', 'floor', 'asphalt', 'grass']);
  for (const [k, s] of Object.entries(K.S)) { const m = s.mesh(K.mat[k], { cast: !noCast.has(k), name: 'news_' + k }); if (m) { if (k === 'glass') m.renderOrder = 1; K.add(m); } }
  if (K.web.length + K.webQuads.length) { const g = new THREE.BufferGeometry(), P = [], N = [], UV = []; for (const q of K.web.concat(K.webQuads)) { const p = q.attributes.position, n = q.attributes.normal, u = q.attributes.uv; for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); UV.push(u.getX(i), u.getY(i)); } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
    const m = new THREE.Mesh(g, patchEm(new THREE.MeshStandardMaterial({ map: K.webTex, roughness: .82, side: THREE.DoubleSide }), U, K, 'web', true)); m.castShadow = m.receiveShadow = true; K.add(m); }
  // placement: local → world (light pools of the street lamps are world positions in the shader)
  const MW = K.group.matrixWorld, QW = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0));
  const W = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(MW), WD = v => v.clone().applyQuaternion(QW);
  K.pools.slice(0, NPOOL).forEach(([x, z, r], i) => { const p = W(x, 0, z); K.uPool.value[i].set(p.x, p.z, r, 1); });
  labelTex.needsUpdate = true; scrTex.needsUpdate = true;
  // press hall lights (warm, × U.lamps)
  const hall = opt.press ? [V(-8, 5.0, 36.5), V(6, 5.0, 36.5), V(2, 5.0, 46.5)].map(p => { const l = new THREE.PointLight('#ffe6c4', 0, 18, 2); l.position.copy(p); K.add(l); return l; }) : [];
  const spotsL = { ...press.spots, ...room.spots };
  if (opt.street) Object.assign(spotsL, {
    crowdStreet1: { pos: V(-8.6, .15, 13.6), yaw: 0 }, crowdStreet2: { pos: V(-3.3, .15, 14.6), yaw: 0 }, crowdStreet3: { pos: V(7.4, .15, 13.2), yaw: -.6 },
    crowdStreet4: { pos: V(-6.6, .15, 29.6), yaw: Math.PI }, crowdStreet5: { pos: V(-1.2, 0, 21.6), yaw: 0 }, crowdStreet6: { pos: V(33.6, .15, 29.6), yaw: Math.PI },
    readerStreet: { pos: V(-18.4, .15, 29.5), yaw: Math.PI * .9 },
  });
  const spots = {}; for (const [k, s] of Object.entries(spotsL)) spots[k] = { pos: s.pos.clone().applyMatrix4(MW), yaw: s.yaw + rot };
  const pagesL = { ...press.pages, ...room.pages }, pages = {};
  for (const [k, p] of Object.entries(pagesL)) pages[k] = { ...p, pos: p.pos.clone().applyMatrix4(MW), normal: WD(p.normal), up: WD(p.up) };
  // cameras (9:16, local [p, l, fov]): eye above head height; a 1.75 m person's head ≈ 10–11 % of the frame height at fov 50 and ≈ 5.7 m
  const camL = {
    street: [[-13.0, 2.85, 14.8], [-1.0, 3.2, 28.5], 52], fly: [[-2.0, 2.9, 14.8], [0, 3.1, 33], 50], facade: [[10, 9.5, 9.0], [-1, 18.5, 33], 58],
    kiosk: [[-16.9, 1.6, 31.2], [-19.3, .95, 28.6], 46], north: [[6, 2.3, 30.5], [-14, 5, 10], 56],
    pressWide: [[-12.6, 3.3, 33.5], [1.5, 2.1, 41.0], 52], pressTowers: [[17.4, 3.7, 34.2], [2, 2.4, 42.5], 54], pressStacker: [[-19.2, 2.6, 39.5], [-8, 1.4, 36.5], 54],
    newsroomWide: [[6.8, 10.0, 33.5], [-11.0, 8.0, 49.5], 54], frosted: [[6.6, 9.35, 42.4], [14, 8.45, 46.3], 50], headlineWall: [[-9.6, 9.3, 46.4], [-14, 8.55, 53.8], 50],
    desks: [[-3.4, 8.85, 38.6], [-6.5, 7.9, 41.2], 50],
  };
  if (press.pages.front1) { const HO = ANCH.headlineOut, n = press.pages.front1.normal; camL.pressHeadline = [HO.clone().addScaledVector(n, 1.22).add(V(.05, .05, 0)).toArray(), HO.clone().add(V(0, .02, 0)).toArray(), 40]; }
  const cams = {};
  for (const [k, [p, l, fov]] of Object.entries(camL)) { const a = W(...p), b = W(...l); cams[k] = [a.x, a.y, a.z, b.x, b.y, b.z, fov]; }
  return {
    group: K.group, cams, spots, pages, cars: street.cars, origin: origin.slice(), rot, toWorld: (x, y, z) => W(x, y, z),
    // set({ headline, second, wallPage, alarm, edition }): 0…1 progress values (see the header); call every frame from the film
    set(s = {}) { Object.assign(K.state, s); },
    update(t) {
      const lm = U.lamps.value;
      K.uK.value.y = Math.floor(t * 2) % 2; K.uK.value.z = Math.floor(t * 3.1 + .5) % 2; K.uK.value.x = K.state.alarm;
      K.uIn.value.set(.19, .18, .165).multiplyScalar(.6 + .4 * lm);
      hall.forEach(l => { l.intensity = 18 + 60 * lm; });
      for (const f of K.anim) f(t);
    },
  };
}

// ── demo: four sheet views per part (?part=street | press | room), view i for t in [i, i + 1) ───────────────────────────────
//   ?st=news_day | news_eve | news_night · ?view=<camera name> pins one camera · ?cards=1 grey 0.6 × 1.75 m stand-in cards on the spots
//   ?street=1 builds the street around the interiors too (default: interiors alone at NEWS_IN_ORIGIN) · ?alarm=1 red alarm light on · ?headline=0…1 · ?sky=<preset of world/skies.js> · ?table=0 (no map table in the newsroom)
export const DEMO_VIEWS = {
  street: [['street', [0, 24]], ['facade', [0, 30]], ['kiosk', [-14, 26]], ['north', [-6, 12]]],
  press: [['pressWide', [0, 41]], ['pressHeadline', [0, 41]], ['pressTowers', [4, 40]], ['pressStacker', [-8, 38]]],
  room: [['newsroomWide', [2, 44]], ['frosted', [8, 45]], ['headlineWall', [-8, 46]], ['desks', [-4, 42]]],
};
export async function demo(ctx) {
  const Q = ctx.Q, L = ctx.L, st = L.STATES[Q.get('st')] ? Q.get('st') : 'news_day', part = DEMO_VIEWS[Q.get('part')] ? Q.get('part') : 'street', inside = part !== 'street';
  ctx.setState(st, false, true);
  // sky: the preset is shown, its light is baked under our own state (bake(state) keeps the block's sun)
  const sk = await ctx.optional('world/skies'); let sky;
  if (sk && sk.build) sky = await sk.build(ctx, { preset: Q.get('sky') || NEWS_SKY[st] });
  else { sky = await (await ctx.optional('world/sky_simple')).build(ctx); sky.set(NEWS_SKY_SIMPLE[st]); }
  sky.bake(st, L.STATES[st].env); ctx.setState(st, inside, true);
  const api = await build(ctx, { street: !inside || Q.get('street') === '1', state: { headline: Q.has('headline') ? +Q.get('headline') : 1, second: 0, wallPage: 1, alarm: Q.get('alarm') === '1' ? 1 : 0 } });
  window.SET = api;   // debugging handle
  // newsroom: the map table of this library stands on the free floor (?table=0 leaves it empty)
  if (part === 'room' && Q.get('table') !== '0') { const mt = await ctx.optional('sets/map_table'); if (mt) await mt.build(ctx, { origin: api.toWorld(ANCH.mapTable.x, ANCH.mapTable.y, ANCH.mapTable.z).toArray(), rot: api.rot }); }
  let cards = [];
  if (Q.get('cards') === '1') {
    const tex = ctex(canvas(120, 350, (g, w, h) => { g.fillStyle = '#8e9196'; g.fillRect(0, 0, w, h); g.fillStyle = '#b7babf'; g.beginPath(); g.arc(w / 2, 56, 46, 0, 7); g.fill(); g.strokeStyle = '#3a3c40'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); }));
    cards = Object.values(api.spots).map(s => { const m = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1.75), ctx.puppetMaterial(tex)); m.geometry.translate(0, .875, 0); m.position.copy(s.pos); ctx.scene.add(m); return m; });
  }
  const views = DEMO_VIEWS[part], pin = Q.get('view');
  return { dur: views.length, update(t) {
    let [name, sh] = views[Math.max(0, Math.min(views.length - 1, Math.floor(t + 1e-6)))];
    if (pin && api.cams[pin]) { name = pin; sh = (Object.values(DEMO_VIEWS).flat().find(v => v[0] === pin) || [0, sh])[1]; }
    const c = api.cams[name], s = api.toWorld(sh[0], 0, sh[1]);
    ctx.setShadowCenter(s.x, s.z); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]);
    api.update(t); for (const m of cards) ctx.faceCamera(m);
  } };
}
