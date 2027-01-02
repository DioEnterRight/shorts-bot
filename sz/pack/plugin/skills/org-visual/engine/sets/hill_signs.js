// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// sets/hill_signs.js: the painted signs of the hill line world, drawn with kit/letter.js: painted plank boards with frames and peeling paint, Victorian letters
// with a block shadow, ribbons, price rosettes, station roundels, gold leaf lettering for train sides, chalk, an enamel coal gauge, a copper cent tag,
// signpost arrows, a fairground board with light bulbs, a newspaper front page and a FINISH banner.
// Every *Canvas function returns a 2D canvas (sRGB); the 3D boards are built by Lt.board (a board with thickness, rounded edge and a frame strip).
// Units of the 3D boards: metres, origin = centre of the board, front facing +Z.
// API (all texts are options with neutral defaults):
//   boothSign(livery, o) / boothSignCanvas(livery, o)    arched kiosk board 2.5 x 1.56 m; livery 'flat' (crimson) | 'hill' (green, dusty and cracked); o.line, o.price
//   boothPosterCanvas(livery, o), timetableCanvas(), backSoonCanvas()            kiosk poster 0.66 x 0.82, timetable 0.5 x 0.62, "Back soon!" card 0.44 x 0.22
//   cityRaceCanvas(o.text), raceBoard() / raceBoardCanvas(o), crate(i) / crateLabelCanvas(i)   race banner 5.5 x 1.38, race board 3.7 x 2.78, coal crate 1.55 x 0.82 x 1.1
//   stationBoard(text, sub, w, h, seed) / stationBoardCanvas(...)                green station board (gold letters, cream line under them)
//   flatHalt(i, o) / flatHaltCanvas(i, o)       crimson halt board 2.6 x 0.65 with a number roundel (o.text = 'FLAT LINE')
//   goldLettersCanvas(text, W, H), chalkCanvas(lines, W, H), gaugeCanvas(), coinTagCanvas()   lettering for train sides and tenders (transparent canvases)
//   arrowSign(text, left) / arrowCanvas(...)    signpost arrow 1.25 x 0.24;   coasterCanvases(o.text) -> [colour, emissive] fairground board 11 x 2.1 with bulbs
//   newspaperCanvas(o), finishBanner() / finishCanvas(o.text), checkerCanvas(n, m, px), texOf(canvas) -> texture, C (palette), GOLD (gold leaf gradient)
// Demo: ?m=sets/hill_signs (every sign as a 3D board on posts in a lit meadow, studio light).
// Example: const b = SN.stationBoard('HILLTOP', 'STATION No. 2'); b.position.set(x, 2.7, z); scene.add(b);
import * as THREE from 'three';
import * as M from '../kit/mat.js';
import * as Lt from '../kit/letter.js';
await Lt.ready();
export const C = { crim: '#9b2030', crimD: '#561018', green: '#1f5c3d', greenD: '#0c2c1d', navy: '#1d3152', navyD: '#0d182c', cream: '#ecdcb4', ink: '#24170e', gold: '#d6a43c', kraft: '#c49d64' };
export const texOf = cv => Lt.tex(cv);
const T = texOf, cream = { fill: '#fdf3d8', fill2: '#e3c992' }, plain = { line: null, block: null, drop: 0, sheen: 0 };
// gold leaf letters: light top, saturated middle, a light band, dark bottom
export const GOLD = [[0, '#fff6d2'], [.42, '#e0ad44'], [.56, '#fbe7a6'], [.7, '#c08a2c'], [1, '#7c5212']];
const cvs = (w, h) => { const cv = Lt.canvas(w, h); return [cv, cv.getContext('2d')]; };

// ── ticket kiosk: arched board on the roof ──
export function boothSignCanvas(livery, o = {}) {
  const flat = livery === 'flat', col = flat ? C.crim : C.green, dk = flat ? C.crimD : C.greenD, W = 1280, H = 800, AK = .22, [cv, c] = cvs(W, H), clip = g => Lt.outline2d(g, 'arch', W, H, { archK: AK });
  c.save(); clip(c); c.clip(); Lt.planks(c, 0, 0, W, H, { col: '#7d5c3c', n: 11, dir: 'v', seed: flat ? 41 : 42 }); c.restore();
  Lt.paint(c, W, H, g => {
    g.fillStyle = col; g.fillRect(0, 0, W, H); Lt.mottle(g, 0, 0, W, H, { cell: 170, a: .18, seed: flat ? 43 : 44 });
    const fd = g.createLinearGradient(0, 0, 0, H * .65); fd.addColorStop(0, 'rgba(255,238,210,.16)'); fd.addColorStop(1, 'rgba(255,238,210,0)'); g.fillStyle = fd; g.fillRect(0, 0, W, H);
    g.lineJoin = 'round'; g.strokeStyle = C.gold; g.lineWidth = 11; Lt.outline2d(g, 'arch', W, H, { archK: AK, i: 36 }); g.stroke(); g.strokeStyle = C.cream; g.lineWidth = 3; Lt.outline2d(g, 'arch', W, H, { archK: AK, i: 56 }); g.stroke();
    Lt.type(g, o.line || (flat ? 'FLAT LINE' : 'HILL LINE'), W / 2, 0, { size: 178, maxW: 1030, sp: 10, sx: .92, ...cream, line: C.ink, lw: .045, block: { col: dk, n: 7, dx: .011, dy: .016 }, drop: .3, arc: { cx: W / 2, cy: 200 + 1700, r: 1700 } });
    Lt.rule(g, 140, 770, 420, { col: C.gold, lw: 4, d: 10 });
    Lt.type(g, 'TICKETS', 455, 508, { font: Lt.F.caps, weight: 700, size: 108, maxW: 600, sp: 8, ...cream, line: C.ink, lw: .04, block: { col: dk, n: 4 }, drop: .25, sheen: .18 });
    Lt.type(g, 'ONE RIDE · ANY STOP', 455, 594, { font: Lt.F.caps, weight: 700, size: 40, maxW: 560, sp: 4, fill: C.cream, ...plain });
    Lt.rule(g, 140, 770, 652, { col: C.gold, lw: 4, d: 10 });
    Lt.rosette(g, 1005, 560, 172, { ring: col });
    Lt.type(g, o.price || (flat ? '3¢' : '5¢'), 1008, 566, { size: 124, maxW: 148, fill: Lt.shade(col, 1.2), fill2: dk, line: C.ink, lw: .035, block: { col: 'rgba(36,23,14,.6)', n: 3 }, drop: 0, sheen: .2 });
  }, { seed: flat ? 45 : 46, wear: flat ? .45 : 1, clip });
  // the deserted hill kiosk: dust on the paint and a crack in the board
  if (!flat) { c.save(); clip(c); c.clip(); c.fillStyle = 'rgba(205,196,176,.2)'; c.fillRect(0, 0, W, H); const Q = Lt.rng(49); c.lineJoin = 'round'; let px = 1080, py = 150; const pts = [[px, py]]; for (let i = 0; i < 9; i++) { px += -30 + Q() * 24; py += 42 + Q() * 30; pts.push([px, py]); }
    c.strokeStyle = 'rgba(255,240,215,.25)'; c.lineWidth = 3; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x + 2, y + 2)); c.stroke(); c.strokeStyle = 'rgba(25,14,6,.85)'; c.lineWidth = 3.5; c.beginPath(); pts.forEach(([x, y]) => c.lineTo(x, y)); c.stroke(); c.restore(); }
  Lt.grime(c, 0, 0, W, H, { a: flat ? .28 : .42, seed: flat ? 47 : 48 }); Lt.grain(c, 0, 0, W, H, { amp: 9, seed: 50 });
  return cv;
}
// 3D: arched board 2.5 x 1.56 m, 7 cm thick, with a brass strip (origin = centre, front to +Z)
export function boothSign(livery, o = {}) { const flat = livery === 'flat';
  return Lt.board({ w: 2.5, h: 1.56, d: .07, kind: 'arch', arch: .22 * 1.56, map: T(boothSignCanvas(livery, o)), edge: M.paint(flat ? C.crimD : C.greenD, { rough: .55, coat: .3 }), frame: { w: .04, d: .03, mat: M.brass(.4) } }); }

// poster on the kiosk front (0.66 x 0.82 m): 'flat' fresh, 'hill' faded and torn (transparent corner -> alphaTest)
export function boothPosterCanvas(livery, o = {}) {
  const flat = livery === 'flat', col = flat ? C.crim : C.green, W = 528, H = 656, [cv, c] = cvs(W, H);
  Lt.paper(c, 0, 0, W, H, { col: '#f0e3c2', seed: flat ? 51 : 52, mott: .2, fibers: 260, dirt: .26 });
  Lt.frame(c, 20, 20, W - 40, H - 40, { col: C.ink, lw: 5, r: 28, in2: 12, lw2: 2 });
  Lt.type(c, o.line || (flat ? 'FLAT LINE' : 'HILL LINE'), W / 2, 92, { font: Lt.F.caps, weight: 700, size: 52, maxW: 400, sp: 6, fill: col, ...plain });
  Lt.rule(c, 84, W - 84, 134, { col, lw: 3, d: 8 });
  if (flat) { Lt.type(c, 'ALL SUMMER', W / 2, 202, { size: 76, maxW: 430, sx: .9, fill: '#2d4a78', fill2: C.navyD, line: C.ink, lw: .03, block: { col: 'rgba(36,23,14,.5)', n: 3 }, drop: 0, sheen: .15 });
    Lt.type(c, 'ONLY', W / 2, 262, { font: Lt.F.caps, weight: 700, size: 34, sp: 10, fill: C.ink, ...plain }); }
  else { c.fillStyle = '#6f8f5a'; c.beginPath(); c.moveTo(70, 330); c.bezierCurveTo(170, 330, 200, 238, 264, 238); c.bezierCurveTo(328, 238, 358, 330, 458, 330); c.closePath(); c.fill(); c.strokeStyle = C.ink; c.lineWidth = 3; c.stroke();
    Lt.loco(c, 216, 240, 96, { body: C.green, smoke: false }); }
  const ry = flat ? 410 : 432; Lt.rosette(c, W / 2, ry, flat ? 106 : 100, { ring: col });
  Lt.type(c, o.price || (flat ? '3¢' : '5¢'), W / 2 + 2, ry + 3, { size: 76, maxW: 92, fill: Lt.shade(col, 1.2), fill2: flat ? C.crimD : C.greenD, line: C.ink, lw: .035, block: { col: 'rgba(36,23,14,.6)', n: 3 }, drop: 0, sheen: .2 });
  Lt.type(c, 'A RIDE', W / 2, 556, { font: Lt.F.caps, weight: 700, size: 42, sp: 8, fill: C.ink, ...plain }); Lt.rule(c, 120, W - 120, 598, { col, lw: 3, d: 7 });
  if (!flat) { c.fillStyle = 'rgba(244,236,214,.34)'; c.fillRect(0, 0, W, H); const Q = Lt.rng(53); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(W, H - 210); let x = W, y = H - 210; while (x > W - 230) { x -= 14 + Q() * 22; y += 10 + Q() * 24; c.lineTo(x, Math.min(H, y)); } c.lineTo(W - 240, H); c.lineTo(W, H); c.closePath(); c.fill(); c.globalCompositeOperation = 'source-over'; }
  Lt.grain(c, 0, 0, W, H, { amp: 9, seed: 54 }); return cv;
}
// timetable beside the poster (0.5 x 0.62 m)
export function timetableCanvas() {
  const W = 320, H = 400, [cv, c] = cvs(W, H); Lt.paper(c, 0, 0, W, H, { col: '#ece2c8', seed: 61, mott: .15, fibers: 120, dirt: .2 }); Lt.frame(c, 10, 10, W - 20, H - 20, { col: C.ink, lw: 3, r: 14, in2: 7, lw2: 1.5 });
  Lt.type(c, 'TRAINS', W / 2, 52, { size: 46, maxW: 240, fill: C.ink, ...plain }); Lt.type(c, 'DEPART  ·  ARRIVE', W / 2, 92, { font: Lt.F.caps, weight: 700, size: 17, sp: 2, fill: C.crim, ...plain });
  const tm = ['6:00', '6:40', '7:20', '8:00', '8:40', '9:20', '10:00', '10:40', '11:20'];
  c.font = `700 21px "${Lt.F.type}"`; c.textBaseline = 'middle'; for (let i = 0; i < tm.length; i++) { const y = 128 + i * 28, [h, m] = tm[i].split(':'), b = `${(+h + (+m + 25 >= 60 ? 1 : 0))}:${String((+m + 25) % 60).padStart(2, '0')}`;
    c.fillStyle = C.ink; c.textAlign = 'left'; c.fillText(tm[i], 40, y); c.textAlign = 'right'; c.fillText(b, W - 40, y); c.fillStyle = 'rgba(36,23,14,.45)'; for (let x = 112; x < W - 112; x += 9) c.fillRect(x, y + 4, 3, 3); }
  c.save(); c.translate(W - 82, H - 52); c.rotate(-.3); c.strokeStyle = 'rgba(178,34,48,.75)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, 34, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 27, 0, 7); c.stroke(); c.restore();
  Lt.type(c, 'ON TIME', W - 82, H - 52, { font: Lt.F.caps, weight: 700, size: 15, maxW: 50, fill: 'rgba(178,34,48,.8)', ...plain, rot: -.3 });
  Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 62 }); return cv;
}
// "Back soon!" card on the shutter of the deserted kiosk (0.44 x 0.22 m)
export function backSoonCanvas() {
  const W = 352, H = 176, [cv, c] = cvs(W, H); Lt.paper(c, 0, 0, W, H, { col: C.kraft, seed: 71, mott: .22, fibers: 80, dirt: .3 });
  c.fillStyle = '#2a2016'; c.beginPath(); c.arc(W / 2, 22, 7, 0, 7); c.fill(); c.strokeStyle = '#e2d8c0'; c.lineWidth = 3; c.beginPath(); c.moveTo(W / 2 - 4, 19); c.lineTo(W / 2 - 70, -2); c.moveTo(W / 2 + 4, 19); c.lineTo(W / 2 + 70, -2); c.stroke();
  Lt.type(c, 'Back soon!', W / 2, H / 2 + 10, { font: Lt.F.hand, weight: 700, size: 66, maxW: 300, fill: '#1e1b22', ...plain, rot: -.05 });
  c.strokeStyle = '#1e1b22'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath(); c.moveTo(70, 140); c.quadraticCurveTo(180, 126, 290, 136); c.stroke();
  Lt.grain(c, 0, 0, W, H, { amp: 10, seed: 72 }); return cv;
}

// ── race ──
// race banner (canvas 5.5 x 1.38 m): cloth weave, three-colour bands at the edges, folds, stitching, brass eyelets, stars, big shaded letters
export function cityRaceCanvas(o = {}) {
  const W = 2048, H = 512, [cv, c] = cvs(W, H); Lt.paper(c, 0, 0, W, H, { col: '#efe3c6', seed: 81, mott: .14, weave: 1, dirt: .14 });
  const bands = [C.crim, '#f4ecd8', C.navy]; for (const top of [true, false]) for (let k = 0; k < 3; k++) { c.fillStyle = bands[k]; c.fillRect(0, top ? k * 14 : H - (k + 1) * 14, W, 14); }
  for (let x = 0; x < W; x += 4) { const v = Math.sin(x / W * Math.PI * 7 + .7) * .5 + .5; c.fillStyle = `rgba(60,40,20,${(v * .08).toFixed(3)})`; c.fillRect(x, 0, 4, H); }
  c.strokeStyle = 'rgba(60,40,20,.35)'; c.lineWidth = 2; c.setLineDash([10, 8]); for (const y of [58, H - 58]) { c.beginPath(); c.moveTo(24, y); c.lineTo(W - 24, y); c.stroke(); } c.setLineDash([]);
  for (const [x, y] of [[46, 82], [W - 46, 82], [46, H - 82], [W - 46, H - 82]]) { c.fillStyle = 'rgba(30,22,12,.6)'; c.beginPath(); c.arc(x + 2, y + 3, 18, 0, 7); c.fill(); const g = c.createRadialGradient(x - 5, y - 6, 2, x, y, 17); g.addColorStop(0, '#f6e7b4'); g.addColorStop(.6, '#b08a3a'); g.addColorStop(1, '#4a3a18');
    c.strokeStyle = g; c.lineWidth = 9; c.beginPath(); c.arc(x, y, 12, 0, 7); c.stroke(); c.fillStyle = '#20180f'; c.beginPath(); c.arc(x, y, 7, 0, 7); c.fill(); }
  for (const sx of [218, W - 218]) { c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6; c.shadowOffsetX = 4; c.shadowOffsetY = 7; Lt.star(c, sx, H / 2 + 4, 72); c.fillStyle = C.navy; c.fill(); c.restore();
    c.lineWidth = 6; c.strokeStyle = C.navyD; c.lineJoin = 'round'; Lt.star(c, sx, H / 2 + 4, 72); c.stroke(); Lt.star(c, sx - 6, H / 2 - 4, 42); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); }
  Lt.type(c, o.text || 'CITY RACE', W / 2, H / 2 + 6, { size: 300, maxW: 1430, sp: 10, fill: '#d63a47', fill2: '#8c1622', line: C.navyD, lw: .04, block: { col: C.navy, n: 8, dx: .009, dy: .015 }, drop: .3, sheen: .26 });
  Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 82 }); return cv;
}
// race board (3.7 x 2.78 m): cream paint on planks, frame, title, red ribbon, a map of the line with ten stations, a locomotive at the start and a flag at the finish
export function raceBoardCanvas(o = {}) {
  const W = 1280, H = 962, [cv, c] = cvs(W, H); Lt.planks(c, 0, 0, W, H, { col: '#8a6a44', n: 6, dir: 'h', seed: 91 });
  Lt.paint(c, W, H, g => {
    g.fillStyle = '#e8d8b0'; g.fillRect(0, 0, W, H); Lt.mottle(g, 0, 0, W, H, { cell: 150, a: .16, seed: 92 }); Lt.mottle(g, 0, 0, W, H, { cell: 30, a: .07, seed: 93 });
    Lt.frame(g, 40, 40, W - 80, H - 80, { col: C.navy, lw: 10, r: 46, in2: 18, lw2: 3, col2: C.crim });
    Lt.type(g, o.title || '10 STATIONS', W / 2, 205, { size: 215, maxW: 1060, sp: 4, fill: '#30507f', fill2: C.navyD, line: C.ink, lw: .035, block: { col: 'rgba(36,23,14,.85)', n: 6 }, drop: .22, sheen: .2 });
    Lt.ribbon(g, W / 2, 428, 880, 128, { col: C.crim });
    Lt.type(g, o.ribbon || '1 RATION OF COAL', W / 2, 431, { size: 84, maxW: 790, sp: 3, ...cream, line: C.ink, lw: .045, block: { col: C.crimD, n: 3 }, drop: 0, sheen: .18 });
    const y = 712, xa = 180, xb = W - 180, st = (xb - xa) / 9;
    g.fillStyle = 'rgba(36,23,14,.7)'; for (let x = xa - 70; x < xb + 70; x += 22) g.fillRect(x, y - 21, 9, 42); g.fillStyle = C.ink; g.fillRect(xa - 80, y - 14, xb - xa + 160, 6); g.fillRect(xa - 80, y + 8, xb - xa + 160, 6);
    for (let i = 0; i < 10; i++) { const x = xa + i * st, last = i === 9; Lt.roundel(g, x, y, 45, { ring: last ? C.crim : C.navy }); Lt.type(g, String(i + 1), x, y + 1, { size: 50, maxW: 62, fill: last ? C.crim : C.navy, ...plain }); }
    Lt.loco(g, xa - 62, y - 62, 124, { body: C.navy }); Lt.flagIcon(g, xb - 6, y - 58, 100);
    for (const [x, t] of [[xa, 'START'], [xb, 'FINISH']]) Lt.type(g, t, x, y + 94, { font: Lt.F.caps, weight: 700, size: 34, sp: 4, fill: C.ink, ...plain });
  }, { seed: 94, wear: .3 });
  Lt.grime(c, 0, 0, W, H, { a: .3, seed: 95 }); Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 96 }); return cv;
}
export function raceBoard(o = {}) { const dk = M.timber('#5a4634'); return Lt.board({ w: 3.7, h: 2.78, d: .08, kind: 'rect', r: .03, map: T(raceBoardCanvas(o)), edge: dk, frame: { w: .07, d: .04, mat: dk } }); }
// crate with a ration of coal: planks, dark corner strips and top rim, a pasted period label, a heap of lumps (origin = centre of the bottom)
export function crateLabelCanvas(i) {
  const W = 576, H = 320, [cv, c] = cvs(W, H); Lt.paper(c, 0, 0, W, H, { col: '#f1e4c3', seed: 101 + i, mott: .18, fibers: 150, dirt: .2 }); Lt.frame(c, 14, 14, W - 28, H - 28, { col: C.crim, lw: 6, r: 26, in2: 10, lw2: 2 });
  Lt.type(c, 'CITY RACE · OFFICIAL', W / 2, 62, { font: Lt.F.caps, weight: 700, size: 28, sp: 4, maxW: 420, fill: C.navy, ...plain });
  Lt.type(c, '1 RATION', W / 2, 160, { size: 116, maxW: 470, fill: '#c23240', fill2: C.crimD, line: C.ink, lw: .035, block: { col: 'rgba(36,23,14,.7)', n: 4 }, drop: .15, sheen: .2 });
  Lt.type(c, 'OF COAL', W / 2, 252, { font: Lt.F.caps, weight: 700, size: 44, sp: 8, fill: C.ink, ...plain }); Lt.lump(c, 96, 250, 26, 3 + i); Lt.lump(c, W - 96, 250, 26, 7 + i);
  c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(W, H - 60); c.lineTo(W, H); c.lineTo(W - 60, H); c.closePath(); c.fill(); c.restore();
  c.save(); c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 6; c.shadowOffsetX = -3; c.shadowOffsetY = -3; const fg = c.createLinearGradient(W - 30, H - 30, W - 50, H - 50); fg.addColorStop(0, '#fbf2dc'); fg.addColorStop(1, '#cdb98e');
  c.fillStyle = fg; c.beginPath(); c.moveTo(W, H - 60); c.lineTo(W - 60, H); c.lineTo(W - 50, H - 50); c.closePath(); c.fill(); c.restore();
  Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 104 + i }); return cv;
}
export function crate(i = 0) {
  const g = new THREE.Group(), W = 1.55, Hc = .82, D = 1.1, dark = M.timber('#5a4634');
  const [sv, sc] = cvs(512, 272); Lt.planks(sc, 0, 0, 512, 272, { col: '#9a7650', n: 4, dir: 'h', seed: 110 + i * 3, gap: 5, knots: .7 }); Lt.grime(sc, 0, 0, 512, 272, { a: .3, seed: 111 + i, streaks: 5 }); Lt.grain(sc, 0, 0, 512, 272, { amp: 8, seed: 112 });
  const side = new THREE.MeshStandardMaterial({ map: T(sv), roughness: .85 }), body = new THREE.Mesh(new THREE.BoxGeometry(W, Hc, D), [side, side, dark, dark, side, side]); body.position.y = Hc / 2; g.add(body);
  for (const sx of [-1, 1]) for (const zParam of [-1, 1]) { const p = new THREE.Mesh(M.G.rbox(.09, Hc + .02, .09, .01), dark); p.position.set(sx * (W / 2 - .02), Hc / 2, zParam * (D / 2 - .02)); g.add(p); }
  for (const [w, d, x, z] of [[W + .06, .07, 0, D / 2], [W + .06, .07, 0, -D / 2], [.07, D, W / 2, 0], [.07, D, -W / 2, 0]]) { const r = new THREE.Mesh(M.G.rbox(w, .07, d, .01), dark); r.position.set(x, Hc - .03, z); g.add(r); }
  const lb = new THREE.Mesh(new THREE.PlaneGeometry(.9, .5), new THREE.MeshStandardMaterial({ map: T(crateLabelCanvas(i)), roughness: .8, alphaTest: .5 })); lb.position.set(0, Hc * .47, D / 2 + .004); g.add(lb);
  // heap: a bumpy mound under the lumps (so the bottom does not show between them) and 80 lumps on its surface
  const Q = Lt.rng(120 + i), mg = new THREE.IcosahedronGeometry(1, 3), P = mg.attributes.position; for (let k = 0; k < P.count; k++) { const f = .9 + Q() * .2; P.setXYZ(k, P.getX(k) * f, Math.max(0, P.getY(k)) * f, P.getZ(k) * f); } mg.computeVertexNormals();
  const mound = new THREE.Mesh(mg, M.coal()); mound.scale.set(W / 2 - .07, .26, D / 2 - .07); mound.position.y = Hc - .08; g.add(mound);
  const N = 80, lumps = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), M.coal(), N), o = new THREE.Object3D();
  for (let k = 0; k < N; k++) { const a = Q() * 6.283, r = Math.sqrt(Q()) * .92, x = Math.cos(a) * r * (W / 2 - .1), z = Math.sin(a) * r * (D / 2 - .1), s = .05 + Q() * .07; o.position.set(x, Hc - .08 + .26 * Math.sqrt(Math.max(0, 1 - r * r)) + s * .2, z);
    o.rotation.set(Q() * 6.3, Q() * 6.3, Q() * 6.3); o.scale.set(s * (1 + Q() * .5), s * (.7 + Q() * .4), s); o.updateMatrix(); lumps.setMatrixAt(k, o.matrix); } g.add(lumps);
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return g;
}

// ── stations ──
// hill station board (e.g. HILLTOP / STATION No. N, or No. N): green paint on planks, gold frame, gold shaded letters, a cream line under them
export function stationBoardCanvas(text, sub, Wp, Hp, seed) {
  const [cv, c] = cvs(Wp, Hp); Lt.planks(c, 0, 0, Wp, Hp, { col: '#7d5c3c', n: Math.max(2, Math.round(Hp / 110)), dir: 'h', seed });
  Lt.paint(c, Wp, Hp, g => { g.fillStyle = C.green; g.fillRect(0, 0, Wp, Hp); Lt.mottle(g, 0, 0, Wp, Hp, { cell: 140, a: .16, seed: seed + 1 });
    Lt.frame(g, 28, 28, Wp - 56, Hp - 56, { col: C.gold, lw: 8, r: Math.min(36, Hp * .14), in2: 13, lw2: 2.5, col2: C.cream });
    const two = !!sub; Lt.type(g, text, Wp / 2, Hp * (two ? .42 : .52), { size: Hp * (two ? .44 : .5), maxW: Wp - 170, sp: Hp * .025, fill: GOLD, line: C.ink, lw: .045, block: { col: C.greenD, n: 6 }, drop: .3, sheen: .15 });
    if (two) Lt.type(g, sub, Wp / 2, Hp * .775, { font: Lt.F.caps, weight: 700, size: Hp * .15, maxW: Wp - 240, sp: Hp * .02, fill: C.cream, ...plain }); }, { seed: seed + 2, wear: .35 });
  Lt.grime(c, 0, 0, Wp, Hp, { a: .26, seed: seed + 3, streaks: 6 }); Lt.grain(c, 0, 0, Wp, Hp, { amp: 8, seed: seed + 4 }); return cv;
}
export function stationBoard(text, sub, w = 3.4, h = .9, seed = 1) { const dk = M.timber('#3b2d20'), Wp = 1280, Hp = Math.round(1280 * h / w);
  return Lt.board({ w, h, d: .05, kind: 'rect', r: .02, map: T(stationBoardCanvas(text, sub, Wp, Hp, 130 + seed * 7)), edge: dk, frame: { w: .035, d: .025, mat: dk }, both: true }); }
// halt of the flat line (name + number in a roundel): crimson paint, cream letters, 2.6 x 0.65 m
export function flatHaltCanvas(i, o = {}) {
  const W = 1024, H = 256, [cv, c] = cvs(W, H); Lt.planks(c, 0, 0, W, H, { col: '#7d5c3c', n: 2, dir: 'h', seed: 140 + i });
  Lt.paint(c, W, H, g => { g.fillStyle = C.crim; g.fillRect(0, 0, W, H); Lt.mottle(g, 0, 0, W, H, { cell: 120, a: .16, seed: 141 + i }); Lt.frame(g, 22, 22, W - 44, H - 44, { col: C.cream, lw: 6, r: 30, in2: 10, lw2: 2 });
    Lt.type(g, o.text || 'FLAT LINE', 418, H * .53, { size: 124, maxW: 640, sp: 6, ...cream, line: C.ink, lw: .045, block: { col: C.crimD, n: 5 }, drop: .25, sheen: .2 });
    Lt.roundel(g, 868, H / 2, 84, { ring: C.navy }); Lt.type(g, String(i + 1), 868, H / 2 + 2, { size: 104, maxW: 120, fill: C.crim, fill2: C.crimD, line: null, block: null, drop: 0, sheen: .15 }); }, { seed: 142 + i, wear: .35 });
  Lt.grime(c, 0, 0, W, H, { a: .26, seed: 143 + i, streaks: 5 }); Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 144 }); return cv;
}
export function flatHalt(i, o = {}) { const dk = M.timber('#3b2d20'); return Lt.board({ w: 2.6, h: .65, d: .035, kind: 'rect', r: .02, map: T(flatHaltCanvas(i, o)), edge: dk, frame: { w: .03, d: .02, mat: dk }, both: true }); }

// ── trains ──
// gold shaded letters on a transparent canvas (names on a tender or coach side)
export function goldLettersCanvas(text, W, H, { size = H * .62, sp = 0, sx = 1 } = {}) {
  const [cv, c] = cvs(W, H); Lt.type(c, text, W / 2, H / 2, { size, maxW: W * .94, sp, sx, fill: GOLD, line: '#2a1a06', lw: .05, block: { col: 'rgba(16,8,0,.8)', n: 3, dx: .01, dy: .014 }, drop: .35, sheen: .12 }); return cv;
}
// chalk on a tender side: lines [text, size, y], underline, chalk grain
export function chalkCanvas(lines, W, H, { under = .47 } = {}) {
  const [cv, c] = cvs(W, H); for (const [t, s, y] of lines) Lt.type(c, t, W / 2, y, { font: Lt.F.chalk, weight: 400, size: s, maxW: W * .88, fill: 'rgba(246,244,236,.95)', ...plain, line: 'rgba(246,244,236,.9)', lw: .022, rot: -.025 });
  c.strokeStyle = 'rgba(246,244,236,.85)'; c.lineWidth = H * .022; c.lineCap = 'round'; c.beginPath(); c.moveTo(W * .14, H * (under + .01)); c.quadraticCurveTo(W * .5, H * (under - .03), W * .86, H * (under + .015)); c.stroke();
  const Q = Lt.rng(141); c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < W * H / 60; i++) { c.globalAlpha = .3 + Q() * .7; c.fillRect(Q() * W, Q() * H, 1 + Q() * 2.5, 1 + Q() * 1.5); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; return cv;
}
// enamel coal gauge FULL / 1/2 / EMPTY for a tender (marks at .94, .5 and .07 of the height)
export function gaugeCanvas() {
  const W = 192, H = 768, [cv, c] = cvs(W, H); c.fillStyle = '#2c2f36'; c.fillRect(0, 0, W, H);
  Lt.paint(c, W, H, g => { g.fillStyle = '#efe6cf'; Lt.rrPath(g, 4, 4, W - 8, H - 8, 22); g.fill(); Lt.mottle(g, 0, 0, W, H, { cell: 60, a: .12, seed: 151 });
    g.strokeStyle = C.navy; g.lineWidth = 12; Lt.rrPath(g, 14, 14, W - 28, H - 28, 16); g.stroke(); g.fillStyle = 'rgba(178,34,48,.85)'; g.fillRect(26, H * .84, W - 52, H * .16 - 26);
    for (let k = 1; k < 20; k++) { const y = H * (1 - k / 20), major = k % 5 === 0; g.fillStyle = C.ink; g.fillRect(26, y - (major ? 3 : 1.5), major ? 64 : 34, major ? 6 : 3); }
    for (const [v, s, f] of [[.94, 'FULL', 40], [.5, '½', 92], [.07, 'EMPTY', 36]]) { const y = H * (1 - v); g.fillStyle = C.ink; g.fillRect(26, y - 5, W - 52, 10); Lt.type(g, s, W / 2, y + (v > .5 ? 52 : v > .3 ? -64 : -44), { size: f, maxW: W - 56, fill: v < .3 ? '#f6ead0' : C.ink, ...plain }); } }, { seed: 152, wear: .6, edge: .05 });
  for (const y of [30, H - 30]) { const g = c.createLinearGradient(0, y, 0, y + 120); g.addColorStop(0, 'rgba(120,60,20,.45)'); g.addColorStop(1, 'rgba(120,60,20,0)'); c.fillStyle = g; c.fillRect(W / 2 - 4, y, 8, y < H / 2 ? 120 : 0); Lt.rivet(c, W / 2, y, 9); }
  Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 153 }); return cv;
}
// "-1 cent" tag: a copper cent (milled edge, struck 1¢) and shaded letters, transparent background
export function coinTagCanvas() {
  const W = 512, H = 256, [cv, c] = cvs(W, H), cx = 126, cy = 128, r = 92;
  c.save(); c.filter = 'blur(4px)'; c.fillStyle = 'rgba(0,0,0,.5)'; c.beginPath(); c.arc(cx + 5, cy + 8, r, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#3a1a08'; c.beginPath(); c.arc(cx, cy, r + 3, 0, 7); c.fill(); const g = c.createRadialGradient(cx - 30, cy - 36, 8, cx, cy, r); g.addColorStop(0, '#ffd2a2'); g.addColorStop(.45, '#d07a3c'); g.addColorStop(1, '#7a3612'); c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  c.strokeStyle = 'rgba(60,24,6,.7)'; c.lineWidth = 2; for (let i = 0; i < 72; i++) { const a = i / 72 * 6.283; c.beginPath(); c.moveTo(cx + Math.cos(a) * (r - 9), cy + Math.sin(a) * (r - 9)); c.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.stroke(); }
  c.strokeStyle = 'rgba(255,220,180,.55)'; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r - 13, 0, 7); c.stroke();
  Lt.type(c, '1¢', cx, cy + 4, { size: 92, maxW: 120, fill: '#ffcf9c', fill2: '#a8501e', line: '#4a1e06', lw: .03, block: { col: 'rgba(60,20,4,.7)', n: 2 }, drop: 0, sheen: .3 });
  Lt.type(c, '−1¢', 374, 132, { size: 140, maxW: 255, fill: '#fff6e0', fill2: '#f0cf78', line: C.ink, lw: .06, block: { col: C.ink, n: 3 }, drop: .5, sheen: .2 }); return cv;
}

// ── surroundings ──
// signpost arrow (1.25 x 0.24 m, tip to the right; left = tip to the left)
export function arrowCanvas(text, left = false) {
  const W = 768, H = 148, TK = .16, K = left ? 'arrowL' : 'arrow', [cv, c] = cvs(W, H), clip = g => Lt.outline2d(g, K, W, H, { tipK: TK }); c.save(); clip(c); c.clip(); Lt.planks(c, 0, 0, W, H, { col: '#8a6a44', n: 1, dir: 'h', seed: 171 }); c.restore();
  Lt.paint(c, W, H, g => { g.fillStyle = '#ecdcb4'; g.fillRect(0, 0, W, H); Lt.mottle(g, 0, 0, W, H, { cell: 80, a: .14, seed: 172 }); g.strokeStyle = C.crim; g.lineWidth = 6; g.lineJoin = 'round'; Lt.outline2d(g, K, W, H, { tipK: TK, i: 14 }); g.stroke();
    Lt.type(g, text, left ? W * TK + W * (1 - TK) / 2 - 8 : W * (1 - TK) / 2 + 8, H / 2 + 2, { weight: 700, size: 66, maxW: W * (1 - TK) - 70, sp: 3, fill: C.ink, line: null, block: null, drop: 0, sheen: 0 }); }, { seed: 173, wear: .55, clip });
  Lt.grime(c, 0, 0, W, H, { a: .3, seed: 174, streaks: 3 }); return cv;
}
export function arrowSign(text, left = false) { return Lt.board({ w: 1.25, h: .24, d: .035, kind: left ? 'arrowL' : 'arrow', tip: .2, map: T(arrowCanvas(text, left)), edge: M.timber('#5a4634'), both: true }); }
// fairground board (11 x 2.1 m): dark blue board, red and cream border, light bulbs (second canvas = emissiveMap), gold circus letters
export function coasterCanvases(o = {}) {
  const W = 2048, H = 392, [cv, c] = cvs(W, H), [ev, e] = cvs(W, H); c.fillStyle = C.navyD; c.fillRect(0, 0, W, H); Lt.mottle(c, 0, 0, W, H, { cell: 120, a: .2, seed: 161 });
  c.strokeStyle = C.crim; c.lineWidth = 34; c.strokeRect(17, 17, W - 34, H - 34); c.strokeStyle = C.cream; c.lineWidth = 6; c.strokeRect(48, 48, W - 96, H - 96); e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  const bulb = (x, y) => { const g = c.createRadialGradient(x - 3, y - 4, 1, x, y, 11); g.addColorStop(0, '#fffbe8'); g.addColorStop(.6, '#ffd36b'); g.addColorStop(1, '#a8741e'); c.fillStyle = g; c.beginPath(); c.arc(x, y, 11, 0, 7); c.fill();
    const q = e.createRadialGradient(x, y, 0, x, y, 17); q.addColorStop(0, '#fff3c4'); q.addColorStop(.5, '#ffb84a'); q.addColorStop(1, 'rgba(0,0,0,0)'); e.fillStyle = q; e.beginPath(); e.arc(x, y, 17, 0, 7); e.fill(); };
  for (let x = 40; x <= W - 40; x += 56) { bulb(x, 17); bulb(x, H - 17); } for (let y = 73; y <= H - 73; y += 56) { bulb(17, y); bulb(W - 17, y); }
  for (const sx of [170, W - 170]) { Lt.star(c, sx, H / 2, 64); c.fillStyle = C.crim; c.fill(); c.lineWidth = 6; c.strokeStyle = '#e9c860'; c.stroke(); }
  Lt.type(c, o.text || 'ROLLER COASTER', W / 2, H / 2 + 4, { font: Lt.F.circus, weight: 400, size: 230, maxW: 1560, sp: 8, fill: GOLD, line: C.ink, lw: .035, block: { col: C.crim, n: 7 }, drop: .3, sheen: .12 });
  Lt.grain(c, 0, 0, W, H, { amp: 6, seed: 162 }); return [cv, ev];
}

// newspaper front page: masthead, headline, a drawing of a locomotive on a hill, columns
export function newspaperCanvas(o = {}) {
  const W = 640, H = 448, [cv, c] = cvs(W, H), L0 = 22, L1 = W / 2 - 16, R0 = W / 2 + 16, R1 = W - 22; Lt.paper(c, 0, 0, W, H, { col: '#efe6d2', seed: 181, mott: .12, fibers: 200, dirt: .12 });
  c.fillStyle = 'rgba(40,30,20,.22)'; c.fillRect(W / 2 - 1.5, 0, 3, H);
  for (const [a, b] of [[L0, L1], [R0, R1]]) { c.fillStyle = C.ink; c.fillRect(a, 64, b - a, 3); c.fillRect(a, 70, b - a, 1); }
  Lt.type(c, o.masthead || 'The Hilltop Herald', (L0 + L1) / 2, 38, { font: Lt.F.head, weight: 400, size: 40, maxW: L1 - L0, fill: C.ink, ...plain });
  Lt.type(c, 'CITY RACE', (L0 + L1) / 2, 102, { size: 44, maxW: L1 - L0 - 8, fill: C.ink, ...plain }); Lt.type(c, 'TODAY!', (L0 + L1) / 2, 146, { size: 34, maxW: L1 - L0 - 8, fill: C.crim, ...plain });
  c.strokeStyle = C.ink; c.lineWidth = 2; c.strokeRect(L0 + 8, 172, L1 - L0 - 16, 128); c.fillStyle = '#ddd2b6'; c.beginPath(); c.moveTo(L0 + 9, 299); c.bezierCurveTo(L0 + 80, 299, L0 + 100, 214, (L0 + L1) / 2, 214); c.bezierCurveTo(L1 - 100, 214, L1 - 80, 299, L1 - 9, 299); c.closePath(); c.fill(); c.stroke();
  Lt.loco(c, (L0 + L1) / 2 - 44, 216, 88, { body: C.ink, paper: '#efe6d2', smoke: false });
  const cols = (a, b, y0, y1) => { const w = (b - a - 10) / 2; for (let k = 0; k < 2; k++) for (let y = y0; y < y1; y += 9) { c.fillStyle = 'rgba(36,23,14,.5)'; c.fillRect(a + k * (w + 10), y, w * ((y * 7) % 11 === 0 ? .55 : 1), 3); } };
  cols(L0, L1, 316, H - 18); Lt.type(c, 'HILL LINE', (R0 + R1) / 2, 98, { size: 30, maxW: R1 - R0, fill: C.green, ...plain }); Lt.type(c, 'NEVER BRAKES', (R0 + R1) / 2, 132, { font: Lt.F.caps, weight: 700, size: 20, sp: 2, maxW: R1 - R0, fill: C.ink, ...plain });
  cols(R0, R1, 156, 290); Lt.type(c, 'FLAT LINE', (R0 + R1) / 2, 316, { size: 26, maxW: R1 - R0, fill: C.crim, ...plain }); cols(R0, R1, 340, H - 18);
  Lt.grain(c, 0, 0, W, H, { amp: 8, seed: 182 }); return cv;
}

// FINISH banner: cloth with a checkered border, shaded letters
export function finishCanvas(o = {}) {
  const W = 1024, H = 256, [cv, c] = cvs(W, H); Lt.paper(c, 0, 0, W, H, { col: '#f1e6cc', seed: 191, mott: .12, weave: .8, dirt: .12 });
  for (const y of [0, H - 34]) for (let i = 0; i < W / 17; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#f6f1e4' : C.ink; c.fillRect(i * 17, y + j * 17, 17, 17); }
  for (const x of [0, W - 120]) for (let i = 0; i < 7; i++) for (let j = 0; j < 11; j++) { c.fillStyle = (i + j) % 2 ? '#f6f1e4' : C.ink; c.fillRect(x + i * 17, 34 + j * 17, 17, 17); }
  Lt.type(c, o.text || 'FINISH', W / 2, H / 2 + 4, { size: 150, maxW: 700, sp: 10, fill: '#d63a47', fill2: '#8c1622', line: C.navyD, lw: .045, block: { col: C.navy, n: 6 }, drop: .25, sheen: .25 });
  Lt.grain(c, 0, 0, W, H, { amp: 7, seed: 192 }); return cv;
}
export function finishBanner(o = {}) { return Lt.board({ w: 4.0, h: 1.0, d: .03, kind: 'rect', r: .02, map: T(finishCanvas(o)), edge: M.paint('#e9dfc6', { rough: .8, coat: .1 }), both: true }); }
// checkered flag / strip (n x m squares)
export function checkerCanvas(n = 4, m = 3, px = 64) { const [cv, c] = cvs(n * px, m * px); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { c.fillStyle = (i + j) % 2 ? '#f4f1e8' : '#17181c'; c.fillRect(i * px, j * px, px, px); } return cv; }

// every canvas for a flat check sheet
export const SHEET = () => [['booth flat', boothSignCanvas('flat')], ['booth hill', boothSignCanvas('hill')], ['poster flat', boothPosterCanvas('flat')], ['poster hill', boothPosterCanvas('hill')],
  ['timetable', timetableCanvas()], ['back soon', backSoonCanvas()], ['city race', cityRaceCanvas()], ['race board', raceBoardCanvas()], ['crate label', crateLabelCanvas(0)],
  ['hilltop', stationBoardCanvas('HILLTOP', 'STATION No. 2', 1280, 339, 137)], ['No. 2', stationBoardCanvas('No. 2', null, 1280, 529, 140)], ['flat halt', flatHaltCanvas(4)],
  ['tender gold', goldLettersCanvas('HILLTOP LINE', 1024, 256, { sp: 8 })], ['coach gold', goldLettersCanvas('FLAT LINE', 2048, 96, { sp: 14 })], ['chalk', chalkCanvas([['COAL RATION', 118, 120], ['1 DAY', 240, 350]], 1024, 512)],
  ['gauge', gaugeCanvas()], ['coin', coinTagCanvas()], ['arrow', arrowCanvas('TO THE TRAINS')], ['coaster', coasterCanvases()[0]]];

// demo: the signs as 3D boards on timber posts in the start meadow of the hill line (sets/hill_line.js + hill_meadow.js), light 'hill', sky hill_day.
//   Views: 0 kiosk boards and signpost arrows, 1 station boards, 2 race board, coal crates and the race banner, 3 fairground board, FINISH banner and a halt board.
export async function demo(ctx) {
  ctx.setRange(.2, 4000);
  const line = await (await import('./hill_line.js')).build(ctx, { state: 'hill' }), MD = await (await import('./hill_meadow.js')).build(ctx, line); line.state('hill');
  const g = new THREE.Group(); line.group.add(g); const post = M.timber('#5a4634'), Z = 33;
  const put = (o, x, y, z = Z) => { o.position.set(x, y, z); g.add(o); return o; }, pole = (x, h, z = Z - .08) => put(new THREE.Mesh(M.G.rbox(.12, h, .12, .012), post), x, h / 2, z);
  // 0: kiosk boards, signpost arrows in front
  put(boothSign('flat'), -41.6, 2.6); put(boothSign('hill'), -38.6, 2.6); for (const x of [-42.6, -40.6, -39.6, -37.6]) pole(x, 2.2);
  pole(-40.1, 1.5, Z + 2.5); put(arrowSign('TO THE TRAINS'), -39.5, 1.25, Z + 2.57); put(arrowSign('TOWN', true), -40.7, .9, Z + 2.57);
  // 1: station board, number board in front
  put(stationBoard('HILLTOP', 'STATION No. 2'), -25, 3.0); for (const x of [-26.5, -23.5]) pole(x, 3.45); put(stationBoard('No. 2', null, 1.5, .62), -25, 1.3, Z + 1.6); pole(-25, 1.0, Z + 1.52);
  // 2: race board with the race banner above, coal crates in front
  put(raceBoard(), -8, 2.4); for (const x of [-9.75, -6.25]) pole(x, 3.8); for (const [k, x] of [[0, -9], [1, -7]]) put(crate(k), x, 0, Z + 1.3);
  { const b = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 1.38), new THREE.MeshStandardMaterial({ map: texOf(cityRaceCanvas()), roughness: .85, side: THREE.DoubleSide })); put(b, -8, 5.5, Z - .3); for (const x of [-10.85, -5.15]) pole(x, 6.3, Z - .32); }
  // 3: fairground board with bulbs, the FINISH banner above, a halt board in front
  { const [cv, ev] = coasterCanvases(), m = new THREE.MeshStandardMaterial({ map: texOf(cv), emissiveMap: texOf(ev), emissive: new THREE.Color(1, .9, .7), emissiveIntensity: 1.2, roughness: .5 }), e = M.paint('#7a1d2e');
    put(new THREE.Mesh(new THREE.BoxGeometry(11, 2.1, .2), [e, e, e, e, m, m]), 16, 3.4); for (const x of [11, 21]) pole(x, 3.4, Z - .14); }
  put(finishBanner(), 16, 6.1, Z - .6); for (const x of [13.9, 18.1]) pole(x, 6.6, Z - .62); put(flatHalt(1), 16, 1.15, Z + 3); for (const x of [14.9, 17.1]) pole(x, 1.4, Z + 2.93);
  g.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
  const P = (x, y, z) => line.toWorld(x, y, z).toArray();
  const cams = { kiosk: [...P(-40.1, 2.0, Z + 15), ...P(-40.1, 2.0, Z), 44], station: [...P(-25, 2.1, Z + 10), ...P(-25, 2.1, Z), 44], race: [...P(-8, 3.1, Z + 15.5), ...P(-8, 3.2, Z), 44], fair: [...P(16, 3.4, Z + 29), ...P(16, 3.6, Z), 44] };
  const names = Object.keys(cams), pin = ctx.Q.get('view'); let cur = '';
  return { dur: names.length, update(t) { const n = pin && cams[pin] ? pin : names[Math.max(0, Math.min(names.length - 1, Math.floor(t + 1e-6)))], c = cams[n];
    if (n !== cur) { cur = n; line.shadowAt(-12, { half: 40, z: Z }); } MD.update(t); ctx.setCam(c.slice(0, 3), c.slice(3, 6), c[6]); ctx.setFocus(Math.hypot(c[0] - c[3], c[1] - c[4], c[2] - c[5]), { max: 0 }); } };
}
