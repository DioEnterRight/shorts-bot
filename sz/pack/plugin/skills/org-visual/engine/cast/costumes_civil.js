// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_civil.js: civilian characters for the character rig (cast/figure.js), collected in CAST_CIVIL (also the default export): town people, passengers, workers, a cook, office people, a dentist, a farmer.
// Same look and construction as cast/costumes.js: white head with a thick outline and frontal face, headwear on top, bell / egg / barrel body with the costume painted on a cylinder,
// thin dark limbs, drawn gloves / mittens and boots. Every def is a copy of the closest pack def (named in brackets) with a new costume, headwear, hair and face.
// Exports: the defs below, CAST_CIVIL = { key: DEF … }, GROUPS (keys by setting: town, race, peaks, line, office, cave, winter), RANKS (crowd factories),
//   vary(key, i) (variant i of a crowd def, cached), exOf (re-export). Usage as for the pack cast: R6.make(ctx, CAST_CIVIL.granny).
//
// Town
//   engineer_scarf = engineer [ENGINEER]: swept-back grey hair, short grey beard, round tortoiseshell glasses; navy wool coat open over a mustard knitted sweater, brown buttons, two orange scarf tails.
//   driver_woman   = driver [ENGINEER]: brown bob with a fringe, sunglasses pushed up on the hair; crimson blouse with white polka dots, pearl buttons, white collar.
//   driver_green   = driver [ENGINEER]: green cap with a white patch, brown sideburns; green zip overalls, pen in the chest pocket, name tag.
//   driver_stache  = driver [ENGINEER]: black hair, big black moustache, permanent scowl; pale blue shirt with white collar and a red tie.
//   cyclist        = cyclist [HERO]: messy blond tuft; yellow quilted jacket with a silver reflective band, jeans.
//   granny         = granny [NURSE]: grey bun, round gold glasses, rosy cheeks; purple knit with pearl buttons, tweed skirt.
//   kid            = child [HERO, short legs]: brown hair with a cowlick; orange-striped tee, blue shorts, teal backpack.
//   mayor_town     = mayor [MAYOR]: the pack mayor's bald head and walrus moustache in a charcoal suit, red tie, gold chain with a medallion.
//   reporter       = reporter [ENGINEER]: black hair with a long braid and a teal tie; teal blazer, white blouse, dark skirt.
//   cameraman      = camera operator [ENGINEER]: short brown hair, stubble, headphones round the neck; ochre vest with four patch pockets over a steel-blue shirt.
//   photographer   = photographer [ENGINEER]: khaki vest-jacket with four patch pockets and studs, tan cap with a visor.
//   radio_reporter = radio reporter [ENGINEER]: orange curls with headphones over them; dark green coat with wooden toggles.
//   shopper        = shopper [ENGINEER]: long blond hair, red headband; sky-blue cardigan with pearl buttons.
// Race
//   fireman_rival  = rival's stoker [FIREMAN]: lean, red polka-dot bandana, soot; black waistcoat over a grey shirt.
//   lady_flowers   = passenger [NURSE]: wide purple hat with flowers, plum dress with a lace collar, bell skirt.
//   gent_flatcap   = passenger [SHOWMAN]: flat grey cap, short moustache, olive double-breasted coat, red scarf.
//   worker_big     = big worker [FIREMAN]: white knotted kerchief, stubble, heavy brows; mustard vest on brown braces, dirt smudges.
//   worker_small   = small worker [STOKER]: oversized grey flat cap, two buck teeth; green shirt with grey braces.
// Peaks
//   cook_camp      = camp cook [FIREMAN]: tall white toque, rosy cheeks, round and cheerful; blue gingham shirt, white apron, tea towel, wooden spoon.
//   worker_miner   = tunnel worker [STOKER]: brown felt hat with a brass lamp, clay smudge; yellow waxed coat with two rows of buttons; small and stocky.
// Line
//   driver_quiet   = small quiet engine driver [OLD]: navy cap with a leather band and brass goggles, dotted sand scarf, cream shirt, denim bib overalls with brass buckles; half-closed lids.
//   cashier        = cashier [ENGINEER]: green eyeshade, round glasses, grey hair; dotted brown waistcoat over a white shirt, dark green tie, watch chain.
// Office (factory officePerson(spec); garments leather, suit, blazer, hoodie, cardigan, shirt, blouse, polo, turtle, overalls)
//   exec_leather   = executive: swept silver hair; black leather jacket over a black tee, jeans.
//   chairman       = chairman: bald with white side hair, rectangular glasses, white moustache; navy suit, red tie.
//   director_f     = director: grey bob; charcoal blazer, cream blouse, pearls, skirt.
//   director_m     = director: parted brown hair, short beard; grey suit, pale blue shirt, blue tie.
//   director_bun   = director: black hair bun; burgundy blazer, black top, trousers.
//   staff_hoodie / staff_cardigan / staff_check / staff_blouse / staff_polo / staff_turtle = six staff in a hoodie · mustard cardigan · red checked shirt · blouse and skirt · polo · roll-neck, blank badge on a strap.
//   journalist     = journalist: parted dark hair, moustache; cream shirt with sleeves rolled and a loose tie.
//   editor         = editor: black bob with a fringe, rectangular glasses; black roll-neck.
//   printer        = printer: blue cap with yellow ear defenders, stubble; blue bib overalls over a cream tee; stocky.
// Cave
//   dentist        = dentist [ENGINEER]: wild grey hair in spikes, head mirror on a band, bushy grey moustache; white coat over dark trousers.
// Winter
//   farmer_sweater = farmer at home [HERO, small]: grey knitted cap with ear flaps and a pompom, Nordic blue sweater with cream bands and diamonds, felt boots.
// Crowds: vary('staff', i) / RANKS.staff(i) returns an office staff def with another garment, colour, hair style and colour, glasses, body width and leg length (i = 0 base look).
// Not ported: the cat (not a rig character), props held by the originals (microphone, camera, ledger, basket), the old episode puppets' hero / rival / fireman / mayor (pack defs exist).
// Costume coordinates as in cast/costumes.js: phi = azimuth around the body (0 front, + = the character's left = right in the image), v = 0 hem … 1 neck (the head covers v > .86).
// Head drawing: Hd.frame (unit R, y toward the crown). Hair on top of the head is drawn in hairTop by blob() (outlined only outside the head circle); face extras in face(c, E) in face units.
import { egg, exOf, MAYOR, ENGINEER, OLD, FIREMAN, HERO } from './costumes.js';
export { exOf };

const OUT = '#1d1722', TAU = Math.PI * 2, HP = Math.PI / 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const LWH = Hd => 2.2 * Hd.wOut / Hd.R;
const yawOf = Hd => Math.atan2(Hd.fx, Hd.fz);
const lightH = Hd => [Hd.l2[0] * Hd.ux[0] + Hd.l2[1] * Hd.ux[1], Hd.l2[0] * Hd.uy[0] + Hd.l2[1] * Hd.uy[1]];
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
const BRASS = '#d9a540', BRASSD = '#7a5418', GOLD = '#e2b24a', GOLDD = '#8a6418', SILV = '#d3d8de', SILVD = '#7d848d', WHT = '#f8f6f1', RED = '#c8283a';

// ═══ drawing helpers (copied from cast/costumes.js, where they are not exported) ═════════════════════════════════════
function furPath(c, cx, cy, rx, ry, rot, n, amp, seed = 1, sharp = .45) {
  const cr = Math.cos(rot), sr = Math.sin(rot), P = (a, s) => { const x = Math.cos(a) * rx * s, y = Math.sin(a) * ry * s; return [cx + x * cr - y * sr, cy + x * sr + y * cr]; };
  c.beginPath();
  for (let i = 0; i < n; i++) {
    const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, h = 1 + amp * (.55 + .9 * hash(seed * 13.7 + i)), m = P((a0 + a1) / 2, h), q0 = P(a0 + (a1 - a0) * .3, 1 + (h - 1) * sharp), q1 = P(a0 + (a1 - a0) * .7, 1 + (h - 1) * sharp), p1 = P(a1, 1);
    if (!i) { const p0 = P(a0, 1); c.moveTo(p0[0], p0[1]); }
    c.quadraticCurveTo(q0[0], q0[1], m[0], m[1]); c.quadraticCurveTo(q1[0], q1[1], p1[0], p1[1]);
  }
  c.closePath();
}
function merged(c, paths, fill, lw) { c.lineJoin = 'round'; for (const p of paths) { p(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } for (const p of paths) { p(); c.fillStyle = fill; c.fill(); } }
// headwear frame for deco: P(x, y) in R units (x along the brim's major axis, y along the hat axis from the head centre), surface S(u, phi), crown, ring, arc, ribs, shade
function hatFrame(A, o0, c) {
  const { C, mj, R, ang, k, e1, Hd } = A, kk = (Hd.el >= -.05 ? 1 : -1) * k;
  const dE = e1 - (o0.e0 + o0.h), o = dE ? { ...o0, e0: o0.e0 + dE } : o0;
  const P = (x, y) => { const q = C(y); return [q[0] + mj[0] * R * x, q[1] + mj[1] * R * x]; };
  const rAt = y => lerp(o.r0, o.r1, clamp((y - o.e0) / o.h));
  const S = (u, ph, ys = o.e0, U1 = .5) => { let r, y; if (u <= U1) { y = lerp(ys, e1, u / U1); r = rAt(y); } else { const b = (u - U1) / (1 - U1) * HP; r = o.r1 * Math.cos(b); y = e1 + o.r1 * (o.dome || 0) * Math.sin(b); } return P(r * Math.sin(ph), y - kk * r * Math.cos(ph)); };
  const ell = (e, rad, q) => { const [x, y] = C(e); c.moveTo(x + mj[0] * rad * R, y + mj[1] * rad * R); c.ellipse(x, y, rad * R, rad * R * q, ang, 0, TAU); };
  const quad = (ea, ra, eb, rb) => { const a = C(ea), b = C(eb); c.moveTo(a[0] - mj[0] * ra * R, a[1] - mj[1] * ra * R); c.lineTo(a[0] + mj[0] * ra * R, a[1] + mj[1] * ra * R); c.lineTo(b[0] + mj[0] * rb * R, b[1] + mj[1] * rb * R); c.lineTo(b[0] - mj[0] * rb * R, b[1] - mj[1] * rb * R); c.closePath(); };
  const crown = () => { c.beginPath(); ell(o.e0, o.r0, k); quad(o.e0, o.r0, e1, o.r1); ell(e1, o.r1, Math.max(k, o.dome || 0)); };
  const ring = (y0, y1, s0, s1 = s0) => { const r0 = rAt(y0) * s0, r1 = rAt(y1) * s1; c.beginPath();
    for (let i = 0; i <= 28; i++) { const ph = -HP + Math.PI * i / 28, p = P(r0 * Math.sin(ph), y0 - kk * r0 * Math.cos(ph)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }
    for (let i = 28; i >= 0; i--) { const ph = -HP + Math.PI * i / 28, p = P(r1 * Math.sin(ph), y1 - kk * r1 * Math.cos(ph)); c.lineTo(p[0], p[1]); } c.closePath(); };
  const arc = (y, s, a0 = -HP, a1 = HP) => { const r = rAt(y) * s; c.beginPath(); for (let i = 0; i <= 24; i++) { const ph = lerp(a0, a1, i / 24), p = P(r * Math.sin(ph), y - kk * r * Math.cos(ph)); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } };
  const al = yawOf(Hd);
  const ribs = (y0, y1, s0, s1, n, lw, col, off = 0) => { const r0 = rAt(y0) * s0, r1 = rAt(y1) * s1; c.strokeStyle = col; c.lineCap = 'round';
    for (let j = 0; j < n; j++) { const a = wrap((j + off) / n * TAU + al), ca = Math.cos(a); if (ca < .05) continue; const p = P(r0 * Math.sin(a), y0 - kk * r0 * ca), q = P(r1 * Math.sin(a), y1 - kk * r1 * ca);
      c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = R * lw * (.3 + .7 * ca); c.stroke(); } };
  const sd = Math.sign(Hd.l2[0] * mj[0] + Hd.l2[1] * mj[1]) || 1;
  const shade = (y, w = 1.15, a = .36) => { const [mx, my] = C(y), g = c.createLinearGradient(mx - mj[0] * sd * R * w, my - mj[1] * sd * R * w, mx + mj[0] * sd * R * w, my + mj[1] * sd * R * w);
    g.addColorStop(0, `rgba(36,16,52,${a})`); g.addColorStop(.45, 'rgba(36,16,52,0)'); g.addColorStop(.82, 'rgba(255,244,222,.16)'); g.addColorStop(1, `rgba(36,16,52,${a * .3})`); return g; };
  const fx = Hd.fx;
  return { P, S, rAt, crown, ring, arc, ribs, shade, kk, al, fx, sd, kx: 1 - .3 * Math.abs(fx), lw: Hd.wOut * 2.2, vis: clamp(1 - Hd.back * 1.6), R, C, mj, ang, e1, Hd, o, dE };
}
const button = (B, ph, v, r = .017, col = BRASS, dk = BRASSD) => B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = .006; c.strokeStyle = dk; c.stroke();
  c.beginPath(); c.arc(-r * .3, r * .3, r * .32, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); });
function nape(Hd, col, y = -.3, o = {}) {
  if (Hd.back < .02) return; const { top = 1.3, jag = .06, seed = 1.3, colL } = o;
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, top); c.lineTo(1.2, top); for (let i = 0; i <= 12; i++) { const x = 1.2 - 2.4 * i / 12; c.lineTo(x, y - jag * Math.abs(Math.sin(i * seed))); }
    c.lineTo(-1.2, top); c.closePath(); c.fillStyle = col; c.fill();
    if (colL) { c.globalAlpha = Hd.back * .6; c.strokeStyle = colL; c.lineWidth = .04; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = -.6 + i * .24, y0 = Math.min(top, .9) - .15; c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + .06, (y0 + y) / 2, x - .02, y + .1); c.stroke(); } }
    c.globalAlpha = 1; });
}
const hatFront = (F, y, dx = 0) => F.P((dx * F.kx) + .45 * F.fx, y - F.kk * F.rAt(y) * .95);
function visor(c, F, col, bw = .62, dd = .15, trim) {
  const { o } = F, bx = .55 * F.fx, w = bw * (1 - .22 * Math.abs(F.fx)), edgeY = x => o.e0 - F.kk * o.r0 * Math.sqrt(Math.max(0, 1 - (x / o.r0) ** 2)), yb0 = edgeY(clamp(bx, -o.r0, o.r0));
  const pts = []; for (let i = 0; i <= 20; i++) { const th = Math.PI + Math.PI * i / 20; pts.push(F.P(bx + w * Math.cos(th), yb0 + .01 + dd * Math.sin(th))); }
  for (let i = 20; i >= 0; i--) { const x = bx - w + 2 * w * i / 20; pts.push(F.P(x, Math.abs(x) < o.r0 ? edgeY(x) + .02 : o.e0)); }
  poly(c, pts); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = F.Hd.wOut * 1.1; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  poly(c, Array.from({ length: 13 }, (_, i) => { const th = Math.PI * 1.15 + Math.PI * .7 * i / 12; return F.P(bx + w * .82 * Math.cos(th), yb0 + .01 + dd * .62 * Math.sin(th)); }));
  c.lineWidth = F.R * (trim ? .04 : .025); c.strokeStyle = trim || 'rgba(255,255,255,.2)'; c.stroke();
}
function fuzz(Hd, parts, col, strand) {
  Hd.frame(c => { const P = parts.map(([x, y, rx, ry, rot, n, amp, seed]) => () => furPath(c, x, y, rx, ry, rot, n, amp, seed)); merged(c, P, col, LWH(Hd));
    const [lx, ly] = lightH(Hd); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); const g = c.createLinearGradient(lx * .6, ly * .6, -lx * .6, -ly * .6); g.addColorStop(0, 'rgba(255,250,240,.12)'); g.addColorStop(1, 'rgba(30,22,50,.3)'); c.fillStyle = g; c.fillRect(-3, -3, 6, 6); c.restore();
    if (strand) { c.strokeStyle = strand; c.lineWidth = .03; c.lineCap = 'round'; parts.forEach(([x, y, rx, ry], j) => { for (let i = 0; i < 4; i++) { const sx = x + (hash(j * 9 + i) - .5) * rx * 1.2, sy = y + (hash(j * 5 + i * 3) - .5) * ry * 1.1; c.beginPath(); c.moveTo(sx, sy + .08); c.quadraticCurveTo(sx + .05, sy, sx, sy - .09); c.stroke(); } }); }
  });
}
const sideFar = (Hd, sg) => Hd.back > .5 || sg * Hd.fx > .45;

// ═══ new shared helpers ══════════════════════════════════════════════════════════════════════════════════════════
// face point (x, y in face units, as in def.face) → canvas point; follows the frontal face drawing as it slides with the head turn
const faceP = (Hd, x, y) => { const d = Hd.def, R = Hd.R * (d.faceS || 1), kx = lerp(1, .9, Math.abs(Hd.fx)), tx = Hd.cx + Hd.fx * Hd.R * .2, ty = Hd.cy + Hd.fy * Hd.R * .12 + Hd.uy[1] * Hd.R * (d.faceY || 0);
  return [tx + (Hd.ux[0] * kx * x + Hd.uy[0] * y) * R, ty + (Hd.ux[1] * kx * x + Hd.uy[1] * y) * R]; };
// star: dir = 1 points up in y-up frames (body, face, head), -1 in y-down frames (hat badges)
const star = (c, r, dir = 1, k = .42, n = 5) => { c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = dir * HP + i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); };
// hat factory: the deco gets the hat frame F of this hat and the options o
const mkHat = (base, fn, o = {}) => { const h = { k: .17, tilt: 0, ...base }; if (fn) h.deco = (c, A) => fn(c, A, hatFrame(A, h, c), h, o); return h; };
const badgeAt = (c, F, y, dx, fn) => { if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; const [x, yy] = hatFront(F, y, dx); c.translate(x, yy); c.rotate(F.ang); c.scale(F.kx, 1); fn(c, F.R); c.restore(); };
const disc = (c, r, fill, lw, stroke = OUT) => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = fill; c.fill(); if (lw) { c.lineWidth = lw; c.strokeStyle = stroke; c.stroke(); } };
// small crown (hat badge, y down): band, three points with balls, three jewels
function crownBadge(c, s, col = GOLD, dk = GOLDD) {
  c.beginPath(); c.moveTo(-s * .9, s * .4); c.lineTo(-s * 1.0, -s * .35); c.lineTo(-s * .5, s * .02); c.lineTo(0, -s * .55); c.lineTo(s * .5, s * .02); c.lineTo(s * 1.0, -s * .35); c.lineTo(s * .9, s * .4); c.closePath();
  c.fillStyle = col; c.fill(); c.lineWidth = s * .16; c.strokeStyle = OUT; c.stroke();
  for (const [x, y] of [[-s, -s * .42], [0, -s * .64], [s, -s * .42]]) { c.beginPath(); c.arc(x, y, s * .15, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = s * .1; c.stroke(); }
  c.fillStyle = dk; c.fillRect(-s * .85, s * .2, s * 1.7, s * .08); for (const [x, cl] of [[-s * .5, '#b8303a'], [0, '#2f5fa8'], [s * .5, '#b8303a']]) { c.beginPath(); c.arc(x, s * .3, s * .09, 0, TAU); c.fillStyle = cl; c.fill(); }
}
// ── costume pieces (B = body painter of the rig) ──
function belt(B, v0, v1, col, buckle = BRASS, inner = null, line = 'rgba(14,6,4,.8)', w = 1.15) {
  B.band(v0, v1, col); B.hline(v0, .006, line); B.hline(v1, .006, line);
  if (buckle) B.spot(0, (v0 + v1) / 2, c => { const h = (v1 - v0) * 1.3, ww = h * w; c.fillStyle = buckle; c.fillRect(-ww / 2, -h / 2, ww, h); c.lineWidth = .006; c.strokeStyle = OUT; c.strokeRect(-ww / 2, -h / 2, ww, h);
    c.fillStyle = inner || col; c.fillRect(-ww * .3, -h * .28, ww * .6, h * .56); c.fillStyle = 'rgba(255,255,230,.5)'; c.fillRect(-ww * .42, h * .24, ww * .35, h * .1); });
}
// cross belts start at the shoulders (v .93: higher, the rig's body profile pinches to the neck and the belts would meet in a point)
function crossBelts(B, col, sides = [-1, 1], W = .1, v1 = .32, line = 'rgba(40,40,60,.7)', v0 = .93) {
  for (const sg of sides) { const p0 = -.8 * sg, p1 = .55 * sg;
    B.poly([[p0 - W, v0], [p0 + W, v0], [p1 + W, v1], [p1 - W, v1]], col, line, .006);
    B.poly([[Math.PI + p0 - W, v0], [Math.PI + p0 + W, v0], [Math.PI + p1 + W, v1], [Math.PI + p1 - W, v1]], col, line, .006); }
}
// one strap over the wearer's left (side 1) or right (side -1) shoulder down to the other hip, front and back
function strap(B, col, side = 1, W = .085, v1 = .36, line = 'rgba(20,14,10,.75)', v0 = .93) {
  const p0 = .8 * side, p1 = -.6 * side, q0 = Math.PI - .8 * side, q1 = Math.PI + .6 * side;
  B.poly([[p0 - W, v0], [p0 + W, v0], [p1 + W, v1], [p1 - W, v1]], col, line, .006); B.poly([[q0 - W, v0], [q0 + W, v0], [q1 + W, v1], [q1 - W, v1]], col, line, .006);
}
function openCollar(B, lapel, shirt = '#fbfaf6', tie = '#15151b', v = .64, w = .24) {
  B.poly([[0, v], [w, 1], [-w, 1]], shirt, 'rgba(60,50,40,.45)', .006);
  if (tie) B.poly([[-.04, .97], [.04, .97], [.05, v + .12], [0, v + .06], [-.05, v + .12]], tie, OUT, .005);
  if (lapel) for (const sg of [-1, 1]) B.poly([[sg * .06, v - .02], [sg * .36, v + .16], [sg * .62, 1], [sg * .3, 1]], lapel, OUT, .007);
}
function dblBreast(B, vs, sp, col, dk, r = .02, edge = 'rgba(0,0,0,.4)') { B.poly([[-.12, .12], [.32, .12], [.32, Math.max(...vs) + .12], [-.12, Math.max(...vs) + .12]], null, edge, .008); for (const v of vs) for (const s of [-1, 1]) button(B, s * sp, v, r, col, dk); }
function flapPocket(B, ph, v, w, h, col, line, btn) { B.poly([[ph - w, v - h], [ph + w, v - h], [ph + w, v], [ph - w, v]], null, line, .006); B.poly([[ph - w - .02, v - .025], [ph + w + .02, v - .025], [ph + w + .02, v + .03], [ph - w - .02, v + .03]], col, OUT, .005); if (btn) button(B, ph, v - .008, .012, btn[0], btn[1]); }
function standCollar(B, col, tabs, v0 = .9) { B.band(v0, 1, col); B.hline(v0, .01, 'rgba(0,0,0,.35)'); if (tabs) for (const sg of [-1, 1]) B.poly([[sg * .07, .995], [sg * .32, .995], [sg * .3, v0 + .015], [sg * .09, v0 + .015]], tabs, OUT, .004); }
const boards = (B, col, edge, btn) => { for (const sg of [-1, 1]) B.spot(sg * 1.35, .92, c => { c.fillStyle = col; c.fillRect(-.065, -.025, .13, .046); c.lineWidth = .006; c.strokeStyle = edge || OUT; c.strokeRect(-.065, -.025, .13, .046); if (btn) { c.beginPath(); c.arc(.04, 0, .012, 0, TAU); c.fillStyle = btn; c.fill(); } }); };
const epaulettes = (B, col, dk, fringe = 7, len = .05) => { for (const sg of [-1, 1]) B.spot(sg * 1.32, .93, c => { c.fillStyle = col; c.fillRect(-.075, -.03, .15, .055); c.lineWidth = .006; c.strokeStyle = dk; c.strokeRect(-.075, -.03, .15, .055);
  for (let i = 0; i < fringe; i++) { c.beginPath(); c.moveTo(-.065 + i * .13 / (fringe - 1), -.03); c.lineTo(-.065 + i * .13 / (fringe - 1), -.03 - len); c.lineWidth = .01; c.strokeStyle = col; c.stroke(); } }); };
// lines in (phi, v) drawn in short pieces, so each piece is clipped to the visible side on its own
function seg(B, p0, v0, p1, v1, lw, col, n = 6) { for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; B.curve([[lerp(p0, p1, a), lerp(v0, v1, a)], [lerp(p0, p1, b), lerp(v0, v1, b)]], lw, col); } }
function quilt(B, v0, v1, step, lw, col, slope = 1.4) { for (let k = -14; k <= 14; k++) for (const s of [-1, 1]) seg(B, k * step - s * slope * .5, v0, k * step + s * slope * .5, v1, lw, col, 8); }
function zig(B, v, amp, step, lw, col) { for (let p = -Math.PI; p < Math.PI; p += step) B.curve([[p, v - amp], [p + step / 2, v + amp], [p + step, v - amp]], lw, col); }
const dots = (B, list, r, col) => { for (const [ph, v] of list) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); }); };

// ── hair, faces ──
// side hair + hair over the crown under a hat (edge of a cap) + back of the head
const sideHair = (col, colL, o = {}) => Hd => { const { y0 = -.3, y1 = .6, k = .17, nY = -.3 } = o; Hd.side(-1, y0, y1, k, col); Hd.side(1, y0, y1, k, col); nape(Hd, col, nY, { colL }); };
// slicked hair with a side parting (no hat): band over the crown with a swoop, parting on the character's right
function slick(Hd, col, colL, colD) {
  Hd.side(-1, -.3, .6, .19, col); Hd.side(1, -.3, .6, .19, col);
  Hd.frame(c => { c.beginPath(); c.moveTo(-1.3, .2); c.quadraticCurveTo(-.75, .34, -.36, .5); c.quadraticCurveTo(.2, .28, .95, .4); c.lineTo(1.3, .25); c.lineTo(1.3, 1.4); c.lineTo(-1.3, 1.4); c.closePath(); c.fillStyle = col; c.fill();
    c.strokeStyle = colD; c.lineWidth = .035; c.lineCap = 'round'; c.beginPath(); c.moveTo(-.36, .5); c.quadraticCurveTo(-.42, .78, -.3, 1.05); c.stroke();
    c.strokeStyle = colL; c.lineWidth = .045; for (const [x0, y0, x1, y1] of [[-.2, .48, .6, .62], [-.15, .66, .55, .86], [-.62, .42, -.55, .8], [-.1, .82, .4, 1.0]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, y1 + .04, x1, y1); c.stroke(); } });
  nape(Hd, col, -.3, { colL });
}
// messy hair poking out under a hat: tufts beyond the head outline at the ears (drawn in hairTop)
function tufts(Hd, col, colL, y = .25) { for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; Hd.frame(c => { const x0 = sg * .9 + Hd.fx * .2, pts = [[x0, y + .25], [x0 + sg * .3, y + .18], [x0 + sg * .12, y + .08], [x0 + sg * .34, y - .02], [x0 + sg * .1, y - .1], [x0 + sg * .26, y - .22], [x0 - sg * .02, y - .25]];
  poly(c, pts); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill(); c.strokeStyle = colL; c.lineWidth = .03; c.beginPath(); c.moveTo(x0 + sg * .05, y + .15); c.lineTo(x0 + sg * .2, y + .05); c.stroke(); }); } }
// bald crown shine (head units)
const shine = Hd => Hd.frame(c => { c.beginPath(); c.ellipse(-.3 + .3 * Hd.fx, .68, .2, .07, .45, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.beginPath(); c.arc(-.02 + .3 * Hd.fx, .78, .035, 0, TAU); c.fill(); });
// white / grey tufts at the ears of a bald head (far one behind the head, as for the pack MAYOR)
const earTuft = (col, colD, k = 1) => (Hd, sg) => { const s = clamp(1 - sg * Hd.fx * .55, .45, 1.25); fuzz(Hd, [[sg * .88 + Hd.fx * .22, -.06, .14 * s * k, .3 * k, sg * .12, 9, .22, 3 + sg]], col, colD); };
// moustaches (face units, above the mouth; they never cover it). s = E.smile lifts the tips.
const TACHE = {
  walrus: (c, E, col, colD) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.3); c.bezierCurveTo(sg * .16, -.24, sg * .34, -.3, sg * .36, -.52 + s); c.bezierCurveTo(sg * .28, -.47, sg * .14, -.46, 0, -.42); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.moveTo(sg * .08, -.34); c.quadraticCurveTo(sg * .2, -.33, sg * .28, -.45); c.lineWidth = .025; c.strokeStyle = colD; c.stroke(); } },
  droop: (c, E, col, colD) => { const s = E.smile * .02; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.3); c.bezierCurveTo(sg * .16, -.25, sg * .3, -.3, sg * .33, -.5); c.quadraticCurveTo(sg * .36, -.66 + s, sg * .3, -.76 + s); c.quadraticCurveTo(sg * .24, -.6, sg * .22, -.46); c.quadraticCurveTo(sg * .12, -.42, 0, -.4); c.closePath();
    c.fillStyle = col; c.fill(); c.lineWidth = .032; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(sg * .1, -.34); c.quadraticCurveTo(sg * .24, -.38, sg * .29, -.6); c.lineWidth = .022; c.strokeStyle = colD; c.stroke(); } },
  handle: (c, E, col, colD) => { const s = E.smile * .03; c.save(); c.translate(0, -.16); c.scale(.82, .82);
    for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.2); c.bezierCurveTo(sg * .12, -.14, sg * .3, -.2, sg * .4, -.16 + s); c.bezierCurveTo(sg * .47, -.12 + s, sg * .47, -.04 + s, sg * .4, -.02 + s);
      c.bezierCurveTo(sg * .43, -.1 + s, sg * .36, -.3, sg * .16, -.33); c.bezierCurveTo(sg * .08, -.34, sg * .02, -.3, 0, -.27); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }
    c.beginPath(); c.moveTo(-.2, -.22); c.quadraticCurveTo(-.1, -.19, -.03, -.24); c.lineWidth = .025; c.strokeStyle = colD; c.stroke(); c.restore(); },
  curl: (c, E, col, colD) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.31); c.bezierCurveTo(sg * .14, -.25, sg * .3, -.34, sg * .38, -.36 + s); c.bezierCurveTo(sg * .48, -.36 + s, sg * .52, -.24 + s, sg * .44, -.2 + s); c.bezierCurveTo(sg * .4, -.24 + s, sg * .42, -.3 + s, sg * .38, -.42 + s);
    c.bezierCurveTo(sg * .26, -.46, sg * .12, -.44, 0, -.39); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .032; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(sg * .1, -.35); c.quadraticCurveTo(sg * .22, -.36, sg * .32, -.4); c.lineWidth = .02; c.strokeStyle = colD; c.stroke(); } },
  full: (c, E, col) => { const s = E.smile * .02; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.29); c.quadraticCurveTo(sg * .2, -.23, sg * .4, -.42 + s); c.quadraticCurveTo(sg * .2, -.39, 0, -.37); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = .03; c.strokeStyle = OUT; c.stroke(); } },
  thin: (c, E, col) => { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * .02, -.34); c.bezierCurveTo(sg * .1, -.39, sg * .2, -.37, sg * .24, -.28 + s); c.lineWidth = .035; c.strokeStyle = col === OUT ? OUT : col; c.lineCap = 'round'; c.stroke(); } },
};
const tache = (kind, col, colD = 'rgba(0,0,0,.35)', frost, k = 1) => (c, E) => { if (k !== 1) { c.save(); c.translate(0, -.32); c.scale(k, k); c.translate(0, .32); } TACHE[kind](c, E, col, colD); if (k !== 1) c.restore(); if (frost) { c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = .022; c.lineCap = 'round'; for (const [x, y] of [[-.28, -.36], [-.14, -.33], [.12, -.34], [.26, -.37], [0, -.32]]) { c.beginPath(); c.moveTo(x - .03, y); c.lineTo(x + .03, y - .04); c.stroke(); } } };
// beards (fuzz on the head, drawn in hairTop so they sit over the chin; never over the mouth)
const BEARD = {
  full: fx => [[fx, -1.1, .58, .27, 0, 12, .18, 3], [fx - .72 * (1 - .3 * Math.max(0, fx * 5)), -.62, .2, .38, .25, 8, .2, 5], [fx + .72 * (1 - .3 * Math.max(0, -fx * 5)), -.62, .2, .38, -.25, 8, .2, 7]],
  short: fx => [[fx, -1.04, .5, .2, 0, 11, .16, 3], [fx - .76, -.56, .16, .34, .25, 7, .18, 5], [fx + .76, -.56, .16, .34, -.25, 7, .18, 7]],
  long: fx => [[fx, -1.12, .56, .3, 0, 12, .16, 3], [fx * 1.1, -1.55, .5, .48, 0, 11, .16, 11], [fx * 1.2, -2.0, .36, .38, 0, 9, .2, 13], [fx - .72, -.56, .2, .4, .25, 8, .2, 5], [fx + .72, -.56, .2, .4, -.25, 8, .2, 7]],
  belt: fx => [[fx, -1.12, .56, .3, 0, 12, .16, 3], [fx * 1.1, -1.6, .54, .55, 0, 11, .16, 11], [fx * 1.25, -2.25, .44, .5, 0, 10, .18, 13], [fx * 1.35, -2.75, .3, .32, 0, 8, .22, 17], [fx - .72, -.56, .2, .4, .25, 8, .2, 5], [fx + .72, -.56, .2, .4, -.25, 8, .2, 7]],
};
const beard = (kind, col, strand) => Hd => { if (Hd.back > .5) return; fuzz(Hd, BEARD[kind](Hd.fx * .2), col, strand); };
// round wire glasses (face units)
function specs(c, d, E, col = '#2c2e36') {
  const ex = d.eyeX ?? .29, ey = (d.eyeY ?? -.1) + .03, r = .23;
  c.save(); c.lineCap = 'round';
  for (const sg of [-1, 1]) { c.beginPath(); c.arc(sg * ex, ey, r, 0, TAU); c.fillStyle = 'rgba(200,225,245,.16)'; c.fill(); c.lineWidth = .045; c.strokeStyle = col; c.stroke();
    c.beginPath(); c.arc(sg * ex, ey, r * .72, 2.3, 2.9); c.lineWidth = .03; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke();
    c.beginPath(); c.moveTo(sg * (ex + r), ey + .03); c.lineTo(sg * .98, ey + .08); c.lineWidth = .035; c.strokeStyle = col; c.stroke(); }
  c.beginPath(); c.moveTo(-(ex - r), ey + .02); c.quadraticCurveTo(0, ey + .1, ex - r, ey + .02); c.lineWidth = .035; c.strokeStyle = col; c.stroke(); c.restore();
}
// monocle on one eye (side -1 = the character's right = image left), glass glint; the chain is drawn in extra (monoChain)
function monocle(c, d, side = -1) {
  const x = side * (d.eyeX ?? .29), y = (d.eyeY ?? -.1) + .03, r = .24;
  c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = 'rgba(210,230,250,.22)'; c.fill(); c.lineWidth = .09; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .045; c.strokeStyle = '#e8b23a'; c.stroke();
  c.beginPath(); c.ellipse(x - r * .35, y + r * .4, r * .28, r * .1, .75, 0, TAU); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill();
}
function monoChain(Hd, side = -1) {
  if (Hd.back > .4) return; const d = Hd.def, x = side * (d.eyeX ?? .29), y = (d.eyeY ?? -.1) + .03, c = Hd.c, a = faceP(Hd, x + side * .17, y - .17), m = faceP(Hd, x + side * .42, -.9), b = faceP(Hd, x + side * .05, -1.32);
  c.save(); c.globalAlpha *= clamp(1 - Hd.back * 2.5); c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m[0], m[1], b[0], b[1]); c.lineWidth = Hd.R * .065; c.strokeStyle = OUT; c.stroke();
  c.setLineDash([Hd.R * .05, Hd.R * .035]); c.lineWidth = Hd.R * .032; c.strokeStyle = '#ffe08a'; c.stroke(); c.setLineDash([]); c.restore();
}
// curved pipe in the mouth corner (the craftsman's trait): stem from the corner, bowl hanging forward and down, upright
const PIPE = '#8e4c22', PIPEL = '#c97f43', PIPED = '#4b240e', STEM = '#2a1c15';
function pipe(Hd, S) {
  if (Hd.back > .45 || Hd.fx < -.62) return; const E = (S && S.E) || {}, d = Hd.def, my = d.mouthY ?? -.52, w = E.mw ?? .13, s = E.smile ?? .15, mxo = (E.mouthX || 0) * .09, x0 = mxo + w * .8, y0 = my + s * .05 + (E.mouthX || 0) * .07 - .01;
  const c = Hd.c, P = (x, y) => faceP(Hd, x, y), R = Hd.R, st = [[x0, y0], [x0 + .16, y0 - .04], [x0 + .3, y0 - .14], [x0 + .38, y0 - .22]].map(p => P(p[0], p[1]));
  c.save(); c.globalAlpha *= clamp(1 - Hd.back * 2.2); c.lineCap = 'round'; c.lineJoin = 'round';
  poly(c, st); c.lineWidth = R * .11; c.strokeStyle = OUT; c.stroke(); poly(c, st); c.lineWidth = R * .055; c.strokeStyle = STEM; c.stroke();
  const bx = x0 + .43, by = y0 - .16, q = [[bx - .11, by + .1], [bx + .11, by + .1], [bx + .1, by - .08], [bx, by - .16], [bx - .1, by - .08]].map(p => P(p[0], p[1]));
  c.beginPath(); c.moveTo(q[0][0], q[0][1]); c.lineTo(q[1][0], q[1][1]); c.lineTo(q[2][0], q[2][1]); c.quadraticCurveTo(q[3][0], q[3][1] , q[4][0], q[4][1]); c.closePath();
  c.fillStyle = PIPE; c.fill(); c.lineWidth = R * .06; c.strokeStyle = OUT; c.stroke();
  const t0 = P(bx - .1, by + .1), t1 = P(bx + .1, by + .1); c.beginPath(); c.moveTo(t0[0], t0[1]); c.lineTo(t1[0], t1[1]); c.lineWidth = R * .05; c.strokeStyle = PIPED; c.stroke();
  const g0 = P(bx - .06, by + .04), g1 = P(bx - .05, by - .07); c.beginPath(); c.moveTo(g0[0], g0[1]); c.lineTo(g1[0], g1[1]); c.lineWidth = R * .03; c.strokeStyle = PIPEL; c.stroke(); c.restore();
}
// rosy cheeks, freckles, smears, eye bags, wrinkles (face units)
const cheeks = (c, a = .35) => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .52, -.34, .13, .08, 0, 0, TAU); c.fillStyle = `rgba(236,118,128,${a})`; c.fill(); } };
const freckles = c => { c.fillStyle = 'rgba(200,110,60,.55)'; for (const [x, y] of [[-.5, -.26], [-.44, -.34], [-.56, -.36], [.5, -.26], [.44, -.34], [.56, -.36]]) { c.beginPath(); c.arc(x, y, .025, 0, TAU); c.fill(); } };
const smear = (c, x, y, col, k = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, .2 * k); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.beginPath(); c.ellipse(x, y, .2 * k, .12 * k, -.4, 0, TAU); c.fillStyle = g; c.fill(); };
const bags = (c, d, a = .5) => { const ex = d.eyeX ?? .29, ey = d.eyeY ?? -.1; for (const sg of [-1, 1]) { c.beginPath(); c.arc(sg * ex, ey - .03, .16, -2.4, -.75); c.lineWidth = .03; c.strokeStyle = `rgba(110,96,140,${a})`; c.stroke(); } };
const wrinkles = (c, n = 2) => { c.lineWidth = .025; c.strokeStyle = 'rgba(110,96,140,.5)'; c.lineCap = 'round'; for (let i = 0; i < n; i++) { c.beginPath(); c.moveTo(-.3, .5 + i * .09); c.quadraticCurveTo(0, .54 + i * .09, .3, .5 + i * .09); c.stroke(); } };
const stubble = c => { c.fillStyle = 'rgba(60,50,60,.35)'; for (let i = 0; i < 26; i++) { const a = -2.6 + hash(i * 3.3) * 2.1, r = .62 + hash(i * 7.1) * .26; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r * .9 - .05, .016, 0, TAU); c.fill(); } };

// ═══ headwear decos (c, A, F = hat frame, h = hat, o = options) ═════════
function flatD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip();
  if (o.tweed) for (let j = 0; j < 30; j++) { const a = wrap(j / 30 * TAU + F.al), ca = Math.cos(a); if (ca < .05) continue; for (let i = 0; i < 6; i++) { const p = F.S(.1 + i * .15, a), q = (i % 2 ? 1 : -1) * R * .04; c.beginPath(); c.moveTo(p[0] - q, p[1] - R * .04); c.lineTo(p[0] + q, p[1] + R * .04); c.lineWidth = R * .02 * (.4 + .6 * ca); c.strokeStyle = i % 2 ? o.tweed[0] : o.tweed[1]; c.stroke(); } }
  for (const s of [-.9, 0, .9]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .12) continue; poly(c, Array.from({ length: 11 }, (_, i) => F.S(.45 + .55 * i / 10, a))); c.lineWidth = R * .03; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.25, .35); c.fill(); c.restore();
  const [bx, by] = F.P(0, e1 + oo.r1 * (oo.dome || 0)); c.beginPath(); c.ellipse(bx, by, R * .1, R * .05, F.ang, 0, TAU); c.fillStyle = h.colD; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; visor(c, F, o.visor || h.colD, .66, .16); c.restore();
}
// soft felt hat with a brim (the rig draws brim, crown and band): crown dent, feather, brim shade
function feltD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .55, 1.1, .32); c.fill();
  const a = F.P(-.35, e1 + .02), b = F.P(.1, e1 - .12), d = F.P(.4, e1 + .03); c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(b[0], b[1], d[0], d[1]); c.lineWidth = R * .03; c.strokeStyle = 'rgba(0,0,0,.35)'; c.stroke(); c.restore();
  if (o.feather) { const s = F.fx > .35 ? -1 : 1, base = F.P(s * .5, oo.e0 + .22), tip = F.P(s * 1.15, e1 + .75), m1 = F.P(s * 1.3, oo.e0 + .5), m2 = F.P(s * .55, e1 + .5);
    c.beginPath(); c.moveTo(base[0], base[1]); c.quadraticCurveTo(m1[0], m1[1], tip[0], tip[1]); c.quadraticCurveTo(m2[0], m2[1], base[0], base[1]); c.closePath(); c.lineWidth = F.lw * .8; c.strokeStyle = OUT; c.stroke(); c.fillStyle = o.feather; c.fill();
    c.beginPath(); c.moveTo(base[0], base[1]); c.quadraticCurveTo(lerp(m1[0], m2[0], .5), lerp(m1[1], m2[1], .5), tip[0], tip[1]); c.lineWidth = R * .025; c.strokeStyle = 'rgba(150,140,170,.8)'; c.stroke(); }
}
// leather flying helmet (pack AVIATOR flying cap): seams, fleece rim, goggle strap, goggles up on the forehead
function toqueD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, P = [[-.5, e1 + .2, .42], [.48, e1 + .22, .42], [0, e1 + .42, .48]].map(([x, y, r], i) => { const [px, py] = F.P(x * F.kx, y); return () => furPath(c, px, py, R * r, R * r * .85, F.ang, 9, .08, 3 + i, .4); });
  merged(c, P, h.col, F.lw); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); c.fillStyle = F.shade(e1 + .3, 1.3, .2); c.fillRect(-1e4, -1e4, 2e4, 2e4); c.restore();
  c.save(); F.crown(); c.clip(); F.ribs(oo.e0, e1, 1, 1, 22, .02, 'rgba(120,112,130,.35)'); c.restore();
  const y0 = oo.e0 - .02, y1 = oo.e0 + .18; F.ring(y0, y1, 1.04, 1.03); c.fillStyle = h.col; c.fill(); F.ring(y0, y1, 1.04, 1.03); c.lineWidth = A.Hd.wOut * .8; c.strokeStyle = OUT; c.stroke();
}
// royal crown: red velvet cap, eight points with pearls (back ones darker), jewels on the band

// ═══ body proportions (copied from the pack defs) ═══
const G_SLIM = { TL: .58, BW: .19, th: .36, sh: .36, ua: .31, fa: .3, shW: .13, shDrop: .14, hipW: .075, foot: .085, handL: .13, handW: .088, cuffL: .055 };
const G_TALL = { TL: .62, BW: .17, th: .39, sh: .39, ua: .32, fa: .31, shW: .12, shDrop: .13, hipW: .07, foot: .088, handL: .13, handW: .086, cuffL: .05 };
const G_MID = { TL: .58, BW: .2, th: .35, sh: .35, ua: .3, fa: .29, shW: .14, shDrop: .15, hipW: .08, foot: .09, handL: .13, handW: .09, cuffL: .05 };
const G_STOUT = { R: .26, TL: .64, BW: .2, th: .29, sh: .29, ua: .3, fa: .29, shW: .18, shDrop: .19, hipW: .1, foot: .088, ankle: .065, handL: .135, handW: .1, cuffL: .07, bootK: 1.1 };
const G_BARREL = { TL: .62, BW: .21, th: .3, sh: .3, ua: .3, fa: .29, shW: .17, shDrop: .17, hipW: .09, foot: .088, handL: .135, handW: .1, cuffL: .07, bootK: 1.08 };
const G_SHORTWIDE = { TL: .54, BW: .21, th: .29, sh: .29, ua: .28, fa: .27, shW: .19, shDrop: .17, hipW: .1, foot: .085, handL: .13, handW: .095, cuffL: .05, bootK: 1.05 };
const G_SMALL = { TL: .54, BW: .19, th: .29, sh: .29, ua: .29, fa: .28, shW: .13, shDrop: .14, hipW: .075, foot: .082, handL: .125, handW: .09, cuffL: .05 };

// ═══ new shared helpers ══════════════════════════════════════════════════════════════════════════════════════════
const BOOT_BLK = { col: '#18171d', sole: '#0b0a0e', lace: null }, BOOT_BRN = { col: '#4b3527', sole: '#1e140e', lace: '#d9c09a' }, SHOE_BLK = { col: '#26242b', sole: '#0c0b0e', lace: null };
const SNEAK = { col: '#fbfbf8', sole: '#c3c9d2', lace: '#d9483a' };
const G_KID = { R: .26, TL: .42, BW: .17, th: .25, sh: .25, ua: .24, fa: .23, shW: .12, shDrop: .12, hipW: .065, foot: .075, handL: .115, handW: .08, cuffL: .04 };
// hair shape on the head, drawn in hairTop: outlined only outside the head circle, so the hairline on the face stays clean; hl = highlight strokes [x0, y0, x1, y1]
function blob(Hd, path, col, hl, colL) {
  Hd.frame(c => {
    c.save(); c.beginPath(); c.rect(-5, -5, 10, 10); c.arc(0, 0, 1, 0, TAU, true); c.clip('evenodd'); path(c); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.restore();
    path(c); c.fillStyle = col; c.fill();
    if (hl) { c.save(); path(c); c.clip(); c.strokeStyle = colL || 'rgba(255,255,255,.4)'; c.lineWidth = .04; c.lineCap = 'round'; c.globalAlpha = .7;
      for (const [x0, y0, x1, y1] of hl) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + .05, Math.max(y0, y1) + .05, x1, y1); c.stroke(); } c.restore(); }
  });
}
const circ = (c, x, y, r) => { c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU); };
// hair tops (head units, y toward the crown); every path starts its own beginPath
const TOPS = {
  swept: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.28, .75, -.7, 1.32, .1, 1.32); c.bezierCurveTo(.85, 1.32, 1.28, .8, 1.05, .02); c.lineTo(.9, .4); c.quadraticCurveTo(.5, .72, 0, .66); c.quadraticCurveTo(-.55, .6, -.9, .3); c.closePath(); },
  short: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.14, 0, 1.14); c.bezierCurveTo(.6, 1.14, 1.18, .7, 1.05, .02); c.lineTo(.9, .36); c.lineTo(.7, .5); c.lineTo(.45, .62); c.lineTo(.2, .56); c.lineTo(-.1, .66); c.lineTo(-.4, .58); c.lineTo(-.7, .5); c.lineTo(-.9, .3); c.closePath(); },
  parted: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.2, .7, -.6, 1.18, 0, 1.18); c.bezierCurveTo(.6, 1.18, 1.2, .7, 1.05, .02); c.lineTo(.92, .35); c.quadraticCurveTo(.7, .6, .2, .7); c.quadraticCurveTo(-.2, .64, -.5, .5); c.quadraticCurveTo(-.8, .46, -.9, .25); c.closePath(); },
  pixie: c => { c.beginPath(); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.16, 0, 1.16); c.bezierCurveTo(.6, 1.16, 1.18, .7, 1.05, .02); c.lineTo(.92, .4); c.quadraticCurveTo(.5, .52, .1, .72); c.quadraticCurveTo(-.3, .5, -.6, .6); c.lineTo(-.9, .3); c.closePath(); },
  buzz: c => { c.beginPath(); c.moveTo(-1.02, .05); c.bezierCurveTo(-1.08, .65, -.55, 1.04, 0, 1.04); c.bezierCurveTo(.55, 1.04, 1.08, .65, 1.02, .05); c.lineTo(.88, .45); c.quadraticCurveTo(0, .78, -.88, .45); c.closePath(); },
  curly: c => { c.beginPath(); for (let i = 0; i <= 10; i++) { const a = .05 + (Math.PI - .1) * i / 10; circ(c, Math.cos(a) * 1.02, Math.sin(a) * 1.02, .3 + (i % 2) * .05); } c.moveTo(-1, 0); c.lineTo(-.9, .5); c.lineTo(.9, .5); c.lineTo(1, 0); c.lineTo(1, 1); c.lineTo(-1, 1); c.closePath(); },
  bob: c => { c.beginPath(); c.moveTo(-1.08, -.7); c.bezierCurveTo(-1.35, .6, -.8, 1.3, 0, 1.3); c.bezierCurveTo(.8, 1.3, 1.35, .6, 1.08, -.7); c.lineTo(.96, -.1); c.lineTo(.92, .3); c.quadraticCurveTo(.5, .62, 0, .56); c.quadraticCurveTo(-.5, .62, -.92, .3); c.lineTo(-.96, -.1); c.closePath(); },
  longhair: c => { c.beginPath(); c.moveTo(-1.08, -1.2); c.bezierCurveTo(-1.4, .5, -.85, 1.3, 0, 1.3); c.bezierCurveTo(.85, 1.3, 1.4, .5, 1.08, -1.2); c.lineTo(.96, -.2); c.lineTo(.92, .3); c.quadraticCurveTo(.4, .66, -.1, .6); c.quadraticCurveTo(-.6, .58, -.92, .3); c.lineTo(-.96, -.2); c.closePath(); },
  bun: c => { c.beginPath(); circ(c, 0, 1.3, .3); c.moveTo(-1.05, .02); c.bezierCurveTo(-1.18, .7, -.6, 1.12, 0, 1.12); c.bezierCurveTo(.6, 1.12, 1.18, .7, 1.05, .02); c.lineTo(.92, .36); c.quadraticCurveTo(.5, .62, 0, .6); c.quadraticCurveTo(-.5, .62, -.92, .36); c.closePath(); },
  wild: c => { c.beginPath(); const n = 13; for (let i = 0; i <= n; i++) { const a = Math.PI * 1.06 - Math.PI * 1.12 * i / n, r = i % 2 ? 1.0 : 1.34 + .1 * Math.sin(i * 2.3); c.lineTo(Math.cos(a) * r, Math.sin(a) * r * 1.02); }
    c.lineTo(.9, .42); c.lineTo(.5, .52); c.lineTo(.2, .44); c.lineTo(-.1, .56); c.lineTo(-.4, .46); c.lineTo(-.7, .52); c.lineTo(-.9, .4); c.closePath(); },
};
// hair set for a head without headwear: side hair + top (hairTop) + back of the head for long styles
function hairDo(style, col, colL, o = {}) {
  const top = TOPS[style], hl = o.hl || [[-.5, 1.0, .3, 1.05], [-.2, .85, .5, .9]];
  const long = style === 'bob' || style === 'longhair';
  return {
    hairCol: col,
    hair(Hd) { if (!long) { Hd.side(-1, -.3, .55, .2, col); Hd.side(1, -.3, .55, .2, col); } nape(Hd, col, long ? -.7 : -.3, { colL }); },
    hairTop(Hd) { if (top) blob(Hd, top, col, style === 'buzz' ? null : hl, colL); if (o.extra) o.extra(Hd); },
  };
}
// spectacles in face units: round or rectangular rims, bridge and temples
function spectacles(c, d, o = {}) {
  const { kind = 'round', col = '#2c2e36', lw = .045, r = .23, tint = 'rgba(200,225,245,.16)' } = o, ex = d.eyeX ?? .29, ey = (d.eyeY ?? -.1) + .03;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const sg of [-1, 1]) {
    c.beginPath(); if (kind === 'rect') c.roundRect(sg * ex - r * 1.05, ey - r * .78, r * 2.1, r * 1.56, .06); else c.arc(sg * ex, ey, r, 0, TAU);
    c.fillStyle = tint; c.fill(); c.lineWidth = lw; c.strokeStyle = col; c.stroke();
    c.beginPath(); c.arc(sg * ex, ey, r * .72, 2.3, 2.9); c.lineWidth = .03; c.strokeStyle = 'rgba(255,255,255,.7)'; c.stroke();
    c.beginPath(); c.moveTo(sg * (ex + r), ey + .03); c.lineTo(sg * .98, ey + .08); c.lineWidth = .035; c.strokeStyle = col; c.stroke();
  }
  c.beginPath(); c.moveTo(-(ex - r), ey + .02); c.quadraticCurveTo(0, ey + .1, ex - r, ey + .02); c.lineWidth = .035; c.strokeStyle = col; c.stroke(); c.restore();
}
// headphones: arch over the crown (kind 'over') or round the neck (kind 'neck'), cups at the sides
function phones(Hd, o = {}) {
  const { col = '#5f626e', cup = '#4a4c58', kind = 'over' } = o; if (Hd.back > .6) return;
  Hd.frame(c => { const fx = Hd.fx * .15; c.lineCap = 'round';
    c.beginPath(); if (kind === 'over') { c.moveTo(-1.0 + fx, .05); c.bezierCurveTo(-1.12, 1.55, 1.12, 1.55, 1.0 + fx, .05); } else { c.moveTo(-.98 + fx, -.55); c.bezierCurveTo(-.9, -1.75, .9, -1.75, .98 + fx, -.55); }
    c.lineWidth = .15; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .075; c.strokeStyle = col; c.stroke();
    for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; const x = sg * (kind === 'over' ? 1.0 : .98) + fx, y = kind === 'over' ? .02 : -.6;
      c.beginPath(); c.roundRect(x - .17, y - .3, .34, .6, .14); c.fillStyle = cup; c.fill(); c.lineWidth = .08; c.strokeStyle = OUT; c.stroke();
      c.beginPath(); c.roundRect(x - .08, y - .17, .16, .34, .07); c.lineWidth = .03; c.strokeStyle = 'rgba(255,255,255,.25)'; c.stroke(); } });
}
// rib knit ticks: columns of thin vertical lines
const ribs = (B, p0, p1, v0, v1, step, lw, col) => { for (let p = p0; p <= p1; p += step) B.vline(p, v0, v1, lw, col); };
// patch pocket with a flap and a button (breast and hip pockets of vests, coats, overalls)
const patchPocket = (B, ph, v, w, h, col, line, btn) => { B.poly([[ph - w, v - h], [ph + w, v - h], [ph + w, v], [ph - w, v]], col, line, .006); B.poly([[ph - w - .01, v - .028], [ph + w + .01, v - .028], [ph + w + .01, v + .026], [ph - w - .01, v + .026]], col, OUT, .005); if (btn) button(B, ph, v - .01, .012, btn[0], btn[1]); };
// trousers / skirt band at the hem with a centre crease
const trousers = (B, v, col, crease = 'rgba(0,0,0,.35)') => { B.band(0, v, col); B.vline(0, 0, v, .008, crease); };
// pearl necklace / pearl buttons
const pearls = (B, list, r = .014) => { for (const [ph, v] of list) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = '#fbf8f2'; c.fill(); c.lineWidth = .004; c.strokeStyle = 'rgba(120,100,130,.7)'; c.stroke(); }); };
// tuft of spikes over the crown (messy hair): arc over the head with a jagged fringe; wild 0..1 makes the spikes longer
const spiky = (Hd, o) => Hd.frame(c => { const { a0 = .2, a1 = Math.PI - .2, r = 1.1, y = .5, n = 5, amp = .17, col, colL, wild = 1 } = o, [lx] = lightH(Hd), pts = [];
  for (let i = 0; i <= 26; i++) { const a = a0 + (a1 - a0) * i / 26, rr = r + wild * (i % 2 ? .07 : -.015); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const x1 = Math.cos(a1) * .98, x0 = Math.cos(a0) * .98, ye = Math.sin(a0) * .98; for (let i = 0; i <= n * 2; i++) { const q = i / (n * 2), k = Math.pow(Math.sin(q * Math.PI), .6); pts.push([x1 + (x0 - x1) * q, ye + (y - ye) * k + (i % 2 ? -amp : amp * .4) * k]); }
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
  if (colL) { c.strokeStyle = colL; c.lineWidth = .05; c.globalAlpha = .7; for (const q of [.3, .5, .7]) { const x = (x1 + (x0 - x1) * q) + lx * .12; c.beginPath(); c.moveTo(x, y + .22); c.quadraticCurveTo(x + .05, .85, x + .02, .98); c.stroke(); } c.globalAlpha = 1; } });
// ── headwear decos for the civil cast ──
// cap with a visor (baseball / delivery cap): panel seams from the button, optional patch, weave flecks
function capD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip();
  for (const s of [-1.1, 0, 1.1]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; poly(c, Array.from({ length: 11 }, (_, i) => F.S(.4 + .6 * i / 10, a))); c.lineWidth = R * .03; c.strokeStyle = o.seam || 'rgba(0,0,0,.3)'; if (o.stitch) c.setLineDash([R * .05, R * .04]); c.stroke(); c.setLineDash([]); }
  if (o.weave) for (let j = 0; j < 36; j++) { const a = wrap(j / 36 * TAU + F.al), ca = Math.cos(a); if (ca < .05) continue; for (let i = 0; i < 5; i++) { const p = F.S(.1 + i * .17, a + (i % 2) * .06); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + R * .05, p[1] - R * .03); c.lineWidth = R * .02; c.strokeStyle = o.weave; c.stroke(); } }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .34); c.fill(); c.restore();
  const [bx, by] = F.P(0, e1 + oo.r1 * (oo.dome || 0)); c.beginPath(); c.ellipse(bx, by, R * .09, R * .045, F.ang, 0, TAU); c.fillStyle = h.colD; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; visor(c, F, o.visor || h.colD, .64, .16, o.trim); c.restore();
  if (o.patch) badgeAt(c, F, oo.e0 + .22, 0, (cc, RR) => { cc.beginPath(); cc.roundRect(-RR * .17, -RR * .11, RR * .34, RR * .22, RR * .05); cc.fillStyle = o.patch; cc.fill(); cc.lineWidth = RR * .025; cc.strokeStyle = o.patchLine || OUT; cc.stroke();
    cc.beginPath(); cc.moveTo(-RR * .1, RR * .01); cc.quadraticCurveTo(0, -RR * .09, RR * .1, RR * .01); cc.lineWidth = RR * .03; cc.strokeStyle = h.col; cc.stroke(); });
}
// knitted cap: ribbed turned-up cuff, optional ear flaps and pompom (winter wear)
function knitD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, y0 = oo.e0 - .03, y1 = oo.e0 + (o.cuff ?? .24);
  c.save(); F.crown(); c.clip(); F.ribs(oo.e0 + .1, e1, 1, .6, 26, .03, 'rgba(30,34,30,.28)'); F.ribs(oo.e0 + .1, e1, 1, .6, 26, .016, 'rgba(255,255,255,.14)', .5); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .55, 1.2, .3); c.fill(); c.restore();
  F.ring(y0, y1, 1.05, 1.03); c.fillStyle = h.colL; c.fill(); c.save(); F.ring(y0, y1, 1.05, 1.03); c.clip(); F.ribs(y0, y1, 1.05, 1.03, 40, .03, 'rgba(30,34,30,.3)'); F.ring(y0, y1, 1.05, 1.03); c.fillStyle = F.shade((y0 + y1) / 2, 1.2, .3); c.fill(); c.restore();
  F.ring(y0, y1, 1.05, 1.03); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke();
  const [px, py] = F.P(0, e1 + oo.r1 * oo.dome + .03), pr = .2 * R, pom = () => furPath(c, px, py, pr, pr, .3, 11, .18, 5, .5); merged(c, [pom], h.col, F.lw);
  c.save(); pom(); c.clip(); c.strokeStyle = 'rgba(20,24,20,.35)'; c.lineWidth = R * .02; for (const [dx, dy, a] of [[-.35, .1, .5], [.25, .3, 2.3], [.3, -.25, 4], [-.1, -.4, 3.4]]) { c.beginPath(); c.arc(px + dx * pr, py + dy * pr, pr * .22, a, a + 1.6); c.stroke(); } c.restore();
}
// work hat with a lamp on the front (miner's felt hat, brass carbide lamp with a reflector and a flame)
function lampD(c, A, F, h, o) {
  const { R } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .55, 1.2, .42); c.fill();
  for (let i = 0; i < 4; i++) { const q = F.P((hash(i * 3.1) - .5) * 1.2 * F.kx, oo.e0 + .12 + .25 * hash(i * 5.7)); c.beginPath(); c.ellipse(q[0], q[1], R * .12, R * .05, .3, 0, TAU); c.fillStyle = 'rgba(40,24,12,.22)'; c.fill(); }
  c.restore();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; const x = .42 * F.fx, y = oo.e0 + .2, K = F.kx, [px, py] = F.P(x, y - F.kk * .55), [bx, by] = F.P(x, y - F.kk * .7 - .16);
  c.beginPath(); c.moveTo(bx, by); c.lineTo(px, py); c.lineWidth = R * .1; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .06; c.strokeStyle = BRASSD; c.stroke();
  c.beginPath(); c.roundRect(px - R * .13 * K, py - R * .2, R * .26 * K, R * .3, R * .05); c.fillStyle = BRASS; c.fill(); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.ellipse(px, py + R * .2, R * .27 * K, R * .27, F.ang, 0, TAU); c.fillStyle = '#f2d277'; c.fill(); c.lineWidth = A.Hd.wOut * .9; c.stroke();
  c.beginPath(); c.ellipse(px, py + R * .2, R * .17 * K, R * .17, F.ang, 0, TAU); c.fillStyle = '#fff6d8'; c.fill(); c.lineWidth = R * .03; c.strokeStyle = BRASSD; c.stroke();
  c.beginPath(); c.moveTo(px, py + R * .38); c.quadraticCurveTo(px + R * .09, py + R * .2, px, py + R * .1); c.quadraticCurveTo(px - R * .09, py + R * .2, px, py + R * .38); c.fillStyle = '#ffb040'; c.fill();
  c.restore();
}

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// TOWN: engineer with the orange scarf, four drivers, cyclist, granny, kid, mayor, press crew, shopper
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const GL_DARK = (cuff = '#2c2832') => ({ col: '#2c2832', cuff, flare: .12 });
const T = { navy: '#273a66', navyL: '#41599a', navyD: '#131c36', must: '#d9a62e', mustL: '#f5d06e', ora: '#ff7a1a', oraL: '#ffb36a', oraD: '#c2490a', gry: '#bcb7b0', gryL: '#e8e4de', gryD: '#857f78' };
function engineerCostume(B) {
  const c = B.c;
  B.band(0, 1, T.navy); for (let p = -3.1; p < 3.15; p += .09) B.vline(p, .02, .95, .003, 'rgba(200,215,255,.1)');                              // wool twill
  B.poly([[-.2, .02], [.2, .02], [.17, .92], [-.17, .92]], T.must, T.navyD, .008);                                                                   // knitted sweater between the open coat fronts
  ribs(B, -.15, .16, .12, .9, .045, .005, 'rgba(125,80,4,.5)'); B.hline(.12, .012, 'rgba(110,68,0,.6)', -.2, .2);                                      // knit columns, ribbed hem
  for (const sg of [-1, 1]) B.vline(sg * .2, .02, .92, .014, T.navyD);                                                                              // coat edges
  for (const sg of [-1, 1]) B.poly([[sg * .2, .56], [sg * .46, .75], [sg * .54, .99], [sg * .2, .99]], T.navyL, T.navyD, .007);                      // lapels
  for (const v of [.3, .44, .58]) button(B, -.27, v, .016, '#8a5a32', '#2e1a0c');
  patchPocket(B, .72, .3, .14, .1, T.navyL, T.navyD); patchPocket(B, -.72, .3, .14, .1, T.navyL, T.navyD);
  B.hline(.06, .006, 'rgba(170,190,240,.55)');
  B.band(.88, 1, T.ora); ribs(B, -3.1, 3.1, .88, 1, .06, .004, 'rgba(150,45,0,.45)'); B.hline(.88, .008, T.oraD);                                     // scarf round the neck
  for (const [x0, x1, d] of [[-.1, .05, .26], [.07, .2, .14]]) {                                                                                      // two scarf tails with cream and blue stripes
    B.poly([[x0, .9], [x1, .9], [x1 + .03, d], [x0 - .01, d - .04]], T.ora, T.oraD, .008);
    for (const v of [d + .08, d + .13]) B.hline(v, .012, '#fff3e0', x0 + .01, x1 + .02); B.hline(d + .2, .01, T.navy, x0 + .01, x1 + .02); }
}
export const ENGINEER_SCARF = {
  name: 'engineer_scarf', base: T.navy, ...hairDo('swept', T.gry, T.gryL, { extra: beard('short', T.gry, T.gryD), hl: [[-.6, 1.05, .3, 1.15], [-.3, .9, .6, 1.0], [.1, .78, .7, .85]] }),
  brow: T.gryD, browMin: 1, mouthY: -.62, faceY: -.04,
  G: { ...G_MID, TL: .6 }, bodyW: 1.3, top: .84, flare: 1.04,
  face(c) { spectacles(c, ENGINEER_SCARF, { kind: 'round', col: '#8a4f22', lw: .06, r: .21 }); },
  costume: engineerCostume,
  hand: ['#2c2832'], glove: GL_DARK(T.navyL), boot: BOOT_BRN,
  EX: { calm: { open: .62, browA: 1, smile: .2, mw: .12 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 } },
};

const DW = { hb: '#7a4a2a', hbl: '#b07a4e', hbd: '#4a2a14', bl: '#c51d3f', bll: '#e8486a', bld: '#7e0f26' };
function blouseCostume(B) {
  const c = B.c;
  B.band(0, 1, DW.bl);
  for (let j = 0, v = .08; v < .93; v += .1, j++) for (let p = -Math.PI + (j % 2) * .16; p < Math.PI; p += .33) B.spot(p, v, cc => { cc.beginPath(); cc.arc(0, 0, .017, 0, TAU); cc.fillStyle = 'rgba(255,250,245,.95)'; cc.fill(); });   // polka dots
  B.vline(.02, .02, .86, .009, 'rgba(70,0,15,.6)'); pearls(B, [[.04, .26], [.04, .17], [.04, .08]], .015);
  for (const sg of [-1, 1]) B.poly([[sg * .03, .82], [sg * .36, .93], [sg * .24, 1], [sg * .02, 1]], '#fbf8f2', OUT, .007);
}
const sunglassesOnHair = Hd => { if (Hd.back > .5) return; Hd.frame(c => { c.save(); c.translate(Hd.fx * .3 + .06, .92); c.rotate(-.1);
  for (const gx of [-.27, .27]) { c.beginPath(); c.roundRect(gx - .22, -.13, .44, .28, .1); c.fillStyle = '#2a1e2c'; c.fill(); c.lineWidth = .07; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.moveTo(gx - .12, .04); c.lineTo(gx - .02, .08); c.lineWidth = .035; c.strokeStyle = 'rgba(190,210,255,.7)'; c.stroke(); }
  c.beginPath(); c.moveTo(-.05, .04); c.quadraticCurveTo(0, .09, .05, .04); c.lineWidth = .06; c.strokeStyle = OUT; c.stroke(); c.restore(); }); };
export const DRIVER_WOMAN = {
  name: 'driver_woman', base: DW.bl, ...hairDo('bob', DW.hb, DW.hbl, { extra: sunglassesOnHair }),
  brow: DW.hbd, browMin: 1,
  G: { ...G_SLIM, TL: .56 }, bodyW: 1.22, top: .78, flare: 1.28,
  costume: blouseCostume,
  hand: ['#2c2832'], glove: GL_DARK(DW.bl), boot: { col: '#3a2a22', sole: '#16100c', lace: null },
  EX: { calm: { open: .6, browA: 1, smile: .35, mw: .14 }, smile: { open: .55, browA: 1, smile: .9, mw: .19 } },
};

const GC = { g: '#2f9a4e', gl: '#6fd08a', gd: '#17582b', ov: '#4f8a3c', ovl: '#7cb85e', ovd: '#2b5a20', sb: '#5a3a24' };
function greenOveralls(B) {
  const c = B.c;
  B.band(0, 1, GC.ov); ribs(B, -3.1, 3.1, .02, .95, .09, .0025, 'rgba(255,255,255,.1)');
  B.vline(.02, 0, .86, .012, GC.ovd); c.setLineDash([.01, .008]); B.vline(.07, 0, .8, .005, '#d8f0b8'); c.setLineDash([]);
  B.spot(.02, .3, cc => { cc.fillStyle = '#c9ccd0'; cc.fillRect(-.016, -.016, .032, .032); cc.lineWidth = .005; cc.strokeStyle = OUT; cc.strokeRect(-.016, -.016, .032, .032); });   // zip pull
  for (const sg of [-1, 1]) B.poly([[sg * .03, .84], [sg * .4, .9], [sg * .26, 1], [sg * .02, 1]], GC.ov, OUT, .007);
  patchPocket(B, .62, .64, .15, .13, GC.ovl, GC.ovd);
  B.spot(.62, .74, cc => { cc.fillStyle = '#2c63c9'; cc.fillRect(-.012, 0, .02, .07); cc.lineWidth = .004; cc.strokeStyle = OUT; cc.strokeRect(-.012, 0, .02, .07); });             // pen in the pocket
  B.spot(-.62, .66, cc => { cc.beginPath(); cc.ellipse(0, 0, .06, .028, 0, 0, TAU); cc.fillStyle = '#fbf8f2'; cc.fill(); cc.lineWidth = .006; cc.strokeStyle = GC.ovd; cc.stroke(); cc.beginPath(); cc.moveTo(-.035, 0); cc.lineTo(.035, 0); cc.strokeStyle = '#c0392b'; cc.stroke(); });   // name tag
  B.hline(.06, .008, 'rgba(0,0,0,.3)');
}
export const DRIVER_GREEN = {
  name: 'driver_green', base: GC.ov, hairCol: GC.sb, brow: GC.sb, browMin: 1, mouthY: -.56,
  G: { ...G_MID }, bodyW: 1.28, top: .84, flare: 1.02,
  hat: mkHat({ e0: .5, h: .32, r0: 1.0, r1: .9, dome: .55, col: GC.g, colD: GC.gd, colL: GC.gl, tilt: .05, k: .2 }, capD, { patch: '#fbf8f2', patchLine: GC.gd, seam: 'rgba(220,255,225,.7)', stitch: 1, visor: GC.g, trim: 'rgba(220,255,225,.6)' }),
  hair(Hd) { Hd.side(-1, -.45, .5, .2, GC.sb); Hd.side(1, -.45, .5, .2, GC.sb); nape(Hd, GC.sb, -.3); },
  costume: greenOveralls,
  hand: ['#2c2832'], glove: GL_DARK(GC.ov), boot: BOOT_BRN,
  EX: { calm: { open: .62, browA: 1, smile: .25, mw: .13 }, smile: { open: .55, browA: 1, smile: .85, mw: .18 } },
};

const DT = { k: '#2c2832', kl: '#676279', sh: '#8fb2d8', shl: '#c9dcf0', shd: '#4d74a2', tie: '#c8463c', tied: '#7e1a1e' };
function shirtTieCostume(B) {
  const c = B.c;
  B.band(0, 1, DT.sh); B.vline(Math.PI, .05, .85, .006, 'rgba(40,70,110,.4)');
  B.vline(.02, 0, .8, .008, DT.shd); for (const v of [.2, .1]) button(B, .03, v, .014, '#fbf8f2', DT.shd);
  for (const sg of [-1, 1]) B.poly([[sg * .03, .78], [sg * .42, .92], [sg * .3, 1], [sg * .02, 1]], '#eef4fb', OUT, .007);                              // white collar wings
  B.poly([[-.04, .9], [.05, .9], [.08, .26], [.02, .2], [-.04, .26]], DT.tie, DT.tied, .007); B.poly([[-.05, .92], [.07, .92], [.06, .86], [-.04, .86]], '#a82a2c', OUT, .006);   // red tie and knot
  patchPocket(B, -.62, .62, .13, .1, DT.shl, DT.shd);
}
export const DRIVER_STACHE = {
  name: 'driver_stache', base: DT.sh, ...hairDo('short', DT.k, DT.kl), brow: DT.k, browMin: 1, mouthY: -.64, eyeY: -.06,
  G: { ...G_MID, TL: .6 }, bodyW: 1.3, top: .84, flare: 1.02,
  face(c, E) { tache('walrus', DT.k, DT.kl, false, 1.1)(c, E); },
  costume: shirtTieCostume,
  hand: ['#2c2832'], glove: GL_DARK(DT.sh), boot: SHOE_BLK,
  EX: { calm: { open: .6, lidTilt: .7, browA: 1, browTilt: .8, smile: -.55, mw: .14 }, smile: { open: .5, browA: 1, smile: .8, mw: .17 } },
};

const CY = { y: '#f6c71c', yl: '#ffe66e', yd: '#c48a06', hb: '#f4cf55', hbl: '#fff1a6', hbd: '#c08f1c', jean: '#3d5f9e', jeand: '#22396a' };
function cyclistCostume(B) {
  const c = B.c;
  B.band(0, .17, CY.jean); B.hline(.17, .008, CY.jeand); B.vline(0, 0, .16, .008, CY.jeand);
  B.band(.15, 1, CY.y); for (const v of [.36, .62, .86]) { c.setLineDash([.012, .01]); B.hline(v, .006, 'rgba(150,95,0,.7)'); c.setLineDash([]); }
  B.band(.44, .52, '#e6ebef'); B.hline(.44, .006, '#8d9aa4'); B.hline(.52, .006, '#8d9aa4'); B.hline(.48, .004, '#8d9aa4');                                  // reflective band
  B.vline(.03, .15, .98, .012, CY.yd); B.spot(.03, .94, cc => { cc.fillStyle = '#c9ccd0'; cc.fillRect(-.012, -.02, .024, .04); });
  for (const sg of [-1, 1]) { B.poly([[sg * .5, .2], [sg * .76, .2], [sg * .76, .3], [sg * .5, .3]], null, CY.yd, .006); B.vline(sg * 1.3, .17, .8, .006, CY.yd); }
  B.band(.9, 1, CY.yd); B.hline(.9, .008, 'rgba(100,60,0,.5)');
}
export const CYCLIST = {
  name: 'cyclist', base: CY.y, hairCol: CY.hb, brow: CY.hbd, browMin: 1, capShade: .5,
  G: { ...G_SLIM, TL: .58 }, bodyW: 1.2, top: .84, flare: 1.0,
  hair(Hd) { Hd.side(-1, -.2, .7, .18, CY.hb); Hd.side(1, -.2, .7, .18, CY.hb); nape(Hd, CY.hb, -.3, { colL: CY.hbl }); },
  hairTop(Hd) { spiky(Hd, { col: CY.hb, colL: CY.hbl, y: .5, n: 5, amp: .17, wild: 1 }); },
  costume: cyclistCostume,
  hand: ['#2c2832'], glove: { col: '#2c2832', cuff: CY.yd, flare: .1 }, boot: SNEAK,
  EX: { calm: { open: .7, browA: 1, smile: .3, mw: .14 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 } },
};

const GR = { p: '#7a4bb0', pl: '#a983db', pd: '#4a2878', sk: '#56607e', skd: '#2c3248' };
function grannyCostume(B) {
  const c = B.c;
  B.band(0, .36, GR.sk); for (let p = -3.1; p < 3.15; p += .07) B.vline(p, 0, .35, .003, 'rgba(255,255,255,.2)'); B.hline(.34, .008, GR.skd);                // tweed skirt
  B.band(.33, 1, GR.p); ribs(B, -3.1, 3.1, .33, .44, .05, .004, 'rgba(40,10,70,.35)'); B.hline(.44, .008, GR.pd);                                          // knit with a ribbed hem
  B.vline(.03, .44, .9, .009, GR.pd); pearls(B, [[.04, .86], [.04, .72], [.04, .58], [.04, .5]], .016);
  for (const sg of [-1, 1]) B.poly([[sg * .03, .82], [sg * .34, .92], [sg * .22, 1], [sg * .02, 1]], '#fbf8f2', OUT, .007);
}
export const GRANNY = {
  name: 'granny', base: GR.p, ...hairDo('bun', T.gry, T.gryL, { hl: [[-.3, 1.0, .3, 1.02]] }),
  brow: T.gryD, browMin: 1, mouthY: -.54,
  G: { ...G_SMALL, TL: .54 }, bodyW: 1.22, top: .8, flare: 1.26,
  face(c, E) { cheeks(c, .38); spectacles(c, GRANNY, { kind: 'round', col: '#c9a95e', lw: .032, r: .2 }); },
  costume: grannyCostume,
  hand: ['#f6f3ec'], glove: { col: '#f6f3ec', cuff: GR.pl, flare: .1 }, boot: { col: '#8a3048', sole: '#2a0e16', lace: null },
  EX: { calm: { open: .55, browA: 1, smile: .5, mw: .15 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 } },
};

const KD = { hc: '#6b4428', hcl: '#a2704a', hcd: '#3e2414', pk: '#1f8f9a', pkl: '#4fc0c8', pkd: '#105a62', jean: '#3f6db0', or: '#ff8a2a' };
function kidCostume(B) {
  const c = B.c;
  B.band(0, .2, KD.jean); B.vline(0, 0, .19, .008, '#22396a'); B.hline(.2, .008, '#22396a');
  B.band(.19, 1, '#fbf6ee'); for (let v = .26; v < .9; v += .12) B.band(v, v + .06, KD.or);                                                                  // orange-striped tee
  B.panel(Math.PI - .55, Math.PI + .55, .22, .8, KD.pk, 8); B.hline(.8, .01, KD.pkd, Math.PI - .55, Math.PI + .55);                                         // backpack, seen from behind
  for (const sg of [-1, 1]) { B.vline(sg * .62, .35, 1, .05, KD.pkd); B.vline(sg * .62, .35, 1, .034, '#2aa3ae'); }                                           // straps over the shoulders
  B.band(.9, 1, '#fbf6ee'); B.hline(.9, .006, 'rgba(120,100,80,.4)');
}
export const KID = {
  name: 'kid', base: '#fbf6ee', hairCol: KD.hc, brow: KD.hcd, browMin: 1, mouthY: -.5,
  G: { ...G_KID }, bodyW: 1.0, top: .86, flare: 1.0,
  hair(Hd) { Hd.side(-1, -.3, .5, .2, KD.hc); Hd.side(1, -.3, .5, .2, KD.hc); nape(Hd, KD.hc, -.25, { colL: KD.hcl }); },
  hairTop(Hd) { blob(Hd, TOPS.short, KD.hc, [[-.6, 1.0, .3, 1.05], [-.2, .85, .5, .9]], KD.hcl);
    if (Hd.back < .6) Hd.frame(c => { c.beginPath(); c.moveTo(-.2 + Hd.fx * .2, 1.0); c.quadraticCurveTo(-.15, 1.5, .1, 1.5); c.quadraticCurveTo(-.05, 1.3, .05, 1.0); c.closePath(); c.fillStyle = KD.hc; c.fill(); c.lineWidth = LWH(Hd) * .8; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); }); },   // cowlick
  costume: kidCostume,
  hand: ['#2c2832'], glove: { col: '#2c2832', cuff: '#fbf6ee', flare: .08 }, boot: { col: '#fbfbf8', sole: '#4fc0c8', lace: '#1f8f9a' },
  EX: { calm: { open: .8, browA: 1, smile: .5, mw: .15 }, smile: { open: .75, browA: 1, smile: 1, mw: .21 }, laugh: { squint: 1, browA: 1, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 } },
};

// town mayor [pack MAYOR]: same bald head, grey chops and walrus moustache, but a charcoal suit with a red tie and a gold chain with a medallion
const SU = { g: '#3b3e48', gl: '#5c6070', gd: '#1f2128' };
function suitMayor(B) {
  const c = B.c, CH = [[-.55, .78], [-.4, .64], [-.2, .52], [0, .48], [.2, .52], [.4, .64], [.55, .78]];
  B.band(0, 1, SU.g); B.vline(0, 0, .9, .01, SU.gd); B.hline(.05, .008, 'rgba(120,124,150,.4)');
  B.poly([[-.08, 1], [.08, 1], [.2, .34], [-.2, .34]], '#f6f3ec', null);
  for (const sg of [-1, 1]) B.poly([[sg * .08, .42], [sg * .36, .6], [sg * .5, .99], [sg * .12, .99]], SU.gl, OUT, .007);
  B.poly([[-.03, .92], [.04, .92], [.05, .36], [.01, .3], [-.03, .36]], '#c8283a', '#7a1016', .006);
  for (const v of [.2, .1]) button(B, .05, v, .014, '#16171c', '#5c6070');
  B.poly([[-.7, .45], [-.55, .45], [-.57, .5], [-.65, .48], [-.7, .52]], '#fbf8f2', OUT, .005);
  B.curve(CH, .03, '#8a6410'); B.curve(CH, .019, '#e0ae45');
  B.spot(0, .43, cc => { cc.beginPath(); cc.arc(0, 0, .055, 0, TAU); cc.fillStyle = '#e0ae45'; cc.fill(); cc.lineWidth = .009; cc.strokeStyle = '#8a6410'; cc.stroke(); cc.beginPath(); cc.arc(0, 0, .03, 0, TAU); cc.fillStyle = '#c0222b'; cc.fill(); });
}
export const MAYOR_TOWN = { ...MAYOR, name: 'mayor_town', base: SU.g, costume: suitMayor, glove: { col: '#2c2832', cuff: SU.g, flare: .12 }, hand: ['#2c2832'], boot: SHOE_BLK };

const RP = { tq: '#22a090', tql: '#66d2c0', tqd: '#0e5d54', k: '#2c2832', kl: '#676279', sk: '#2c2833' };
function reporterCostume(B) {
  const c = B.c;
  trousers(B, .28, RP.sk, RP.tqd);
  B.band(.26, 1, RP.tq); ribs(B, -3.1, 3.1, .27, .98, .09, .003, 'rgba(255,255,255,.12)');
  B.poly([[-.08, 1], [.12, 1], [.03, .3], [-.02, .3]], '#f8f5ee', null);                                                                           // white blouse
  for (const sg of [-1, 1]) B.poly([[sg * .03, .5], [sg * .36, .7], [sg * .46, .99], [sg * .12, .99]], RP.tql, RP.tqd, .007);                       // lapels
  for (const v of [.5, .4]) button(B, .06, v, .016, '#fff3c4', '#8a6410');
  flapPocket(B, -.6, .36, .12, .08, RP.tql, RP.tqd); flapPocket(B, .6, .36, .12, .08, RP.tql, RP.tqd);
  B.hline(.27, .008, RP.tqd);
}
const braid = (col, colL, tie) => Hd => { if (Hd.back > .7) return; const sg = Hd.fx > .4 ? 1 : -1, x = sg * (1.02 - .1 * Math.abs(Hd.fx)), P = [[x, .15, .22], [x + sg * .08, -.3, .24], [x + sg * .1, -.8, .24], [x + sg * .05, -1.3, .22], [x, -1.75, .2]];
  Hd.frame(c => { const path = () => { c.beginPath(); for (const [px, py, r] of P) circ(c, px, py, r); };
    path(); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); path(); c.fillStyle = col; c.fill();
    c.strokeStyle = colL; c.lineWidth = .03; c.lineCap = 'round'; c.globalAlpha = .6; for (let i = 0; i < P.length - 1; i++) { c.beginPath(); c.moveTo(P[i][0] - .1, P[i][1]); c.quadraticCurveTo(P[i][0] + .1, (P[i][1] + P[i + 1][1]) / 2, P[i + 1][0] - .1, P[i + 1][1]); c.stroke(); } c.globalAlpha = 1;
    c.beginPath(); c.ellipse(x - sg * .02, .42, .15, .2, sg * .5, 0, TAU); c.fillStyle = tie; c.fill(); c.lineWidth = LWH(Hd) * .8; c.stroke(); }); };
export const REPORTER = {
  name: 'reporter', base: RP.tq, ...hairDo('parted', RP.k, RP.kl, { extra: braid(RP.k, RP.kl, RP.tq) }), brow: RP.k, browMin: 1,
  G: { ...G_SLIM, TL: .56 }, bodyW: 1.18, top: .82, flare: 1.18,
  face(c) { cheeks(c, .3); },
  costume: reporterCostume,
  hand: ['#2c2832'], glove: GL_DARK(RP.tq), boot: { col: '#2c2833', sole: '#0c0b10', lace: null },
  EX: { calm: { open: .62, browA: 1, smile: .4, mw: .15 }, surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 } },
};

const CM = { v: '#9a7848', vl: '#c8a570', vd: '#5c4222', s: '#55617a', sl: '#8490ab', sd: '#2c3447', hc: '#4e3524', hcl: '#80593c' };
function cameramanCostume(B) {
  const c = B.c;
  trousers(B, .3, '#3a3f4c', '#1f222b');
  B.band(.28, 1, CM.v); ribs(B, -3.1, 3.1, .3, .98, .06, .003, 'rgba(60,35,5,.16)');
  B.poly([[-.15, .3], [.15, .3], [.12, .98], [-.12, .98]], CM.s, CM.sd, .008);                                                                        // steel-blue shirt between the vest fronts
  for (const v of [.82, .68, .54, .4]) button(B, .02, v, .012, '#dfe4ee', CM.sd);
  for (const sg of [-1, 1]) { B.vline(sg * .15, .3, .98, .012, CM.vd); B.poly([[sg * .15, .98], [sg * .5, .95], [sg * .28, .78]], CM.vl, CM.vd, .006); }
  patchPocket(B, -.55, .72, .14, .12, CM.v, CM.vd); patchPocket(B, .55, .72, .14, .12, CM.v, CM.vd); patchPocket(B, -.62, .46, .16, .13, CM.v, CM.vd); patchPocket(B, .62, .46, .16, .13, CM.v, CM.vd);
}
export const CAMERAMAN = {
  name: 'cameraman', base: CM.v, ...hairDo('short', CM.hc, CM.hcl, { extra: Hd => phones(Hd, { kind: 'neck', col: '#6a6d78', cup: '#4a4c58' }) }), brow: '#2a1a10', browMin: 1,
  G: { ...G_MID, TL: .6 }, bodyW: 1.3, top: .84, flare: 1.02,
  face(c) { stubble(c); },
  costume: cameramanCostume,
  hand: ['#2c2832'], glove: GL_DARK(CM.s), boot: { col: '#3a2c22', sole: '#16100c', lace: '#d9c09a' },
  EX: { calm: { open: .6, browA: 1, smile: .15, mw: .12 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 } },
};

const PH = { k: '#9d9560', kl: '#cbc48e', kd: '#5c5730', c0: '#7d6e48', cl: '#b3a273', cd: '#463b22', tr: '#4d4034', hair: '#6a5a48' };
function photographerCostume(B) {
  const c = B.c;
  trousers(B, .27, PH.tr, '#2a2018');
  B.band(.25, 1, PH.k); ribs(B, -3.1, 3.1, .27, .98, .06, .003, 'rgba(255,255,220,.12)');
  B.vline(.02, .27, .98, .012, PH.kd); for (const v of [.82, .64, .46, .32]) button(B, .045, v, .013, '#3d3a22', PH.kl);                                // stud placket
  for (const sg of [-1, 1]) B.poly([[sg * .04, .8], [sg * .4, .92], [sg * .3, 1], [sg * .03, 1]], PH.k, OUT, .007);
  patchPocket(B, -.55, .74, .14, .12, PH.k, PH.kd); patchPocket(B, .55, .74, .14, .12, PH.k, PH.kd); patchPocket(B, -.62, .48, .16, .13, PH.k, PH.kd); patchPocket(B, .62, .48, .16, .13, PH.k, PH.kd);
  c.setLineDash([.014, .01]); B.hline(.3, .006, 'rgba(60,55,20,.6)'); c.setLineDash([]);                                                                 // cord at the waist
}
export const PHOTOGRAPHER = {
  name: 'photographer', base: PH.k, hairCol: PH.hair, brow: '#3a2c22', browMin: 1,
  G: { ...G_MID, TL: .58 }, bodyW: 1.28, top: .84, flare: 1.02,
  hat: mkHat({ e0: .52, h: .3, r0: 1.0, r1: .92, dome: .52, col: PH.c0, colD: PH.cd, colL: PH.cl, tilt: -.05, k: .2 }, capD, { weave: 'rgba(50,38,10,.5)', visor: PH.c0, stitch: 1, seam: 'rgba(255,240,200,.55)' }),
  hair(Hd) { Hd.side(-1, -.3, .45, .2, PH.hair); Hd.side(1, -.3, .45, .2, PH.hair); nape(Hd, PH.hair, -.3); },
  costume: photographerCostume,
  hand: ['#2c2832'], glove: GL_DARK(PH.k), boot: { col: '#4d4034', sole: '#1b140e', lace: '#d9c09a' },
  EX: { calm: { open: .6, browA: 1, smile: .2, mw: .13 }, surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 } },
};

const RD = { g: '#2f7d50', gl: '#66b383', gd: '#164a2c', c0: '#e0672c', cl: '#f8a060', cd: '#9a3a12' };
function radioCostume(B) {
  const c = B.c;
  trousers(B, .24, '#2a2a32');
  B.band(.22, 1, RD.g); ribs(B, -3.1, 3.1, .24, .98, .08, .003, 'rgba(255,255,255,.1)');
  B.vline(.03, .22, .98, .012, RD.gd);
  for (const v of [.8, .6, .4]) { B.poly([[-.02, v + .02], [.12, v + .02], [.12, v - .03], [-.02, v - .03]], '#8a5a30', OUT, .005); B.hline(v, .006, '#e8c58c', .0, .1); }   // wooden toggles
  for (const sg of [-1, 1]) B.poly([[sg * .04, .72], [sg * .46, .86], [sg * .42, 1], [sg * .03, 1]], RD.gl, RD.gd, .007);                              // wide collar
  patchPocket(B, -.62, .5, .16, .13, RD.g, RD.gd); patchPocket(B, .62, .5, .16, .13, RD.g, RD.gd);
  B.hline(.24, .01, RD.gd);
}
export const RADIO_REPORTER = {
  name: 'radio_reporter', base: RD.g, hairCol: RD.c0, brow: RD.cd, browMin: 1,
  G: { ...G_SLIM, TL: .58 }, bodyW: 1.22, top: .82, flare: 1.08,
  hairBack(Hd) { if (Hd.back > .5) return; Hd.frame(c => { const P = []; for (let i = 0; i <= 12; i++) { const a = Math.PI * 1.08 - i * Math.PI * 1.16 / 12; P.push([Math.cos(a) * 1.12, Math.sin(a) * 1.12 * .9 + .1, .28]); }
    const path = () => { c.beginPath(); for (const [x, y, r] of P) circ(c, x, y, r); }; path(); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); path(); c.fillStyle = RD.c0; c.fill(); }); },
  hairTop(Hd) { if (Hd.back > .5) return;
    Hd.frame(c => { const fx = Hd.fx * .2, P = [[-.62 + fx, .86, .27], [-.2 + fx, 1.0, .28], [.25 + fx, .98, .27], [.68 + fx, .84, .26], [-.9 + fx, .6, .24], [.92 + fx, .56, .22]];
      const path = () => { c.beginPath(); for (const [x, y, r] of P) circ(c, x, y, r); }; path(); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); path(); c.fillStyle = RD.c0; c.fill();
      c.strokeStyle = RD.cl; c.lineWidth = .035; c.lineCap = 'round'; c.globalAlpha = .7; P.forEach(([x, y, r], i) => { c.beginPath(); c.arc(x, y, r * .55, i * 1.9, i * 1.9 + 3.2); c.stroke(); }); c.globalAlpha = 1; });
    phones(Hd, { kind: 'over' }); },
  costume: radioCostume,
  hand: ['#2c2832'], glove: GL_DARK(RD.g), boot: BOOT_BRN,
  EX: { calm: { open: .62, browA: 1, smile: .35, mw: .14 }, laugh: { squint: 1, browA: 1, browY: .08, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .31 } },
};

const SB = { c: '#5fa6da', cl: '#a9d6f4', cd: '#2c6798', h: '#ecd58c', hl: '#fff3c4', hd: '#b9973f' };
function shopperCostume(B) {
  const c = B.c;
  trousers(B, .22, '#3a3d4c');
  B.band(.2, 1, SB.c); ribs(B, -3.1, 3.1, .21, .98, .07, .003, 'rgba(255,255,255,.14)'); B.band(.2, .26, SB.cd); c.setLineDash([.012, .01]); B.hline(.15, .004, 'rgba(235,248,255,.7)'); c.setLineDash([]);
  B.vline(.03, .26, .9, .01, SB.cd); pearls(B, [[.05, .8], [.05, .65], [.05, .5], [.05, .36]], .016);
  for (const sg of [-1, 1]) B.poly([[sg * .03, .8], [sg * .34, .92], [sg * .22, 1], [sg * .02, 1]], SB.cl, SB.cd, .007);
}
const headband = (col) => Hd => { if (Hd.back > .6) return; Hd.frame(c => { c.beginPath(); c.moveTo(-.98 + Hd.fx * .1, .26); c.quadraticCurveTo(0, 1.2, .98 + Hd.fx * .1, .26); c.lineWidth = .17; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke(); c.lineWidth = .1; c.strokeStyle = col; c.stroke(); }); };
export const SHOPPER = {
  name: 'shopper', base: SB.c, ...hairDo('longhair', SB.h, SB.hl, { extra: headband('#e2483a') }), brow: SB.hd, browMin: 1,
  G: { ...G_SLIM, TL: .56 }, bodyW: 1.2, top: .8, flare: 1.18,
  face(c) { cheeks(c, .32); },
  costume: shopperCostume,
  hand: ['#2c2832'], glove: GL_DARK(SB.c), boot: SNEAK,
  EX: { calm: { open: .7, browA: 1, smile: .45, mw: .15 }, smile: { open: .6, browA: 1, smile: .95, mw: .2 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// RACE: the rival's stoker, two passengers, two workers
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const RFIRE_RED = '#c0222b';
export const FIREMAN_RIVAL = {   // [FIREMAN] lean and sooty: red bandana tied on the head, black waistcoat over a grey shirt
  name: 'fireman_rival', base: '#8f9296', hairCol: '#b3222f', brow: '#2a2622', browMin: 1, capShade: .5,
  G: { ...G_SLIM, TL: .5, th: .35, sh: .35 }, bodyW: .9, top: .86, flare: 1.0,
  hair(Hd) { Hd.side(-1, .35, 1.05, .14, '#b3222f'); Hd.side(1, .35, 1.05, .14, '#b3222f'); },
  hairTop(Hd) { Hd.frame(c => { c.beginPath(); c.moveTo(-1.02, .36); c.quadraticCurveTo(0, 1.34, 1.02, .36); c.quadraticCurveTo(0, .62, -1.02, .36); c.lineWidth = LWH(Hd) * .7; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.fillStyle = RFIRE_RED; c.fill();
      for (const [x, y] of [[-.5, .72], [-.1, .9], [.35, .82], [.62, .58], [-.72, .5]]) { c.beginPath(); c.arc(x, y, .055, 0, TAU); c.fillStyle = '#f4efe4'; c.fill(); }
      c.beginPath(); c.moveTo(.98, .42); c.lineTo(1.36, .2); c.lineTo(1.2, .56); c.closePath(); c.stroke(); c.fillStyle = RFIRE_RED; c.fill(); }); },   // knot and tail
  face(c) { for (const [x, y, r, a] of [[-.55, -.4, .13, .5], [.5, -.52, .11, -.4], [.6, .2, .08, .2], [-.2, .42, .07, 0]]) { c.beginPath(); c.ellipse(x, y, r * 1.5, r, a, 0, TAU); c.fillStyle = 'rgba(30,28,36,.4)'; c.fill(); } },   // soot
  costume(B) { B.band(0, 1, '#8f9296'); B.band(0, .5, '#33363c');
    B.panel(-1.5, -.22, .34, 1, '#1b1c20', 6); B.panel(.22, 1.5, .34, 1, '#1b1c20', 6); B.panel(Math.PI - 1.4, Math.PI + 1.4, .34, 1, '#1b1c20', 6);
    for (const y of [.46, .6, .74]) button(B, .3, y, .018); B.hline(.5, .014, '#6a5a44'); B.poly([[-.12, 1], [.12, 1], [0, .82]], RFIRE_RED, '#7a1016', .006); },
  hand: ['#2c2832'], glove: GL_DARK('#33363c'), boot: BOOT_BLK,
  EX: { calm: { open: .45, lidTilt: .2, browA: 1, browTilt: .25, smile: -.1, mw: .12 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 } },
};

const LP = { p1: '#6f3f86', p2: '#57306a', hair: '#6a4630' };
export const LADY_FLOWERS = {   // [NURSE skirt, SHOWMAN slim top] wide purple hat with flowers, plum dress with a lace collar
  name: 'lady_flowers', base: LP.p1, hairCol: LP.hair, brow: '#4a2f1e', browMin: 1,
  G: { ...G_SLIM, TL: .56, th: .3, sh: .3, BW: .16 }, bodyW: 1.2, top: .7, flare: 1.35,
  hat: { e0: .62, h: .3, r0: .78, r1: .66, dome: .55, brim: 1.7, col: '#8a55a2', colD: '#57306a', colL: '#b888cc', band: '#f6c8d8', bandH: .13, tilt: .1, k: .2,
    deco(c, { C, mj, R }) { const cols = ['#ffd24a', '#ff8fa6', '#ffffff', '#ff8fa6', '#ffd24a']; [-.6, -.3, 0, .3, .6].forEach((x, i) => { const [cx, cy] = C(.76 + (i % 2) * .07); c.beginPath(); c.arc(cx + mj[0] * R * x, cy + mj[1] * R * x, R * .13, 0, TAU); c.fillStyle = cols[i]; c.fill(); c.lineWidth = R * .045; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.arc(cx + mj[0] * R * x, cy + mj[1] * R * x, R * .045, 0, TAU); c.fillStyle = '#c8323a'; c.fill(); }); } },
  hair(Hd) { Hd.side(-1, -.5, .62, .2, LP.hair); Hd.side(1, -.5, .62, .2, LP.hair); nape(Hd, LP.hair, -.4); },
  face(c) { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .5, -.3, .13, .08, 0, 0, TAU); c.fillStyle = 'rgba(240,120,140,.4)'; c.fill(); for (const d of [0, .09]) { c.beginPath(); c.moveTo(sg * (.46 + d * .5), .09 + d * .2); c.lineTo(sg * (.55 + d * .6), .17 + d * .1); c.lineWidth = .04; c.strokeStyle = OUT; c.stroke(); } } },   // cheeks and lashes
  costume(B) { const c = B.c;
    B.band(0, 1, LP.p1); for (let i = 0; i < 14; i++) B.vline(i / 14 * TAU + .22, 0, .44, .01, LP.p2);                                                  // skirt folds
    B.band(.44, .5, '#e3ab45'); B.band(.84, 1, '#fbfaf6'); for (let i = 0; i < 12; i++) B.spot(i / 12 * TAU, .84, cc => { cc.beginPath(); cc.arc(0, 0, .03, 0, TAU); cc.fillStyle = '#fbfaf6'; cc.fill(); cc.lineWidth = .005; cc.strokeStyle = 'rgba(80,60,90,.5)'; cc.stroke(); });   // belt, lace collar
    B.spot(0, .76, cc => { cc.beginPath(); cc.ellipse(0, 0, .03, .038, 0, 0, TAU); cc.fillStyle = '#f6c8d8'; cc.fill(); cc.lineWidth = .008; cc.strokeStyle = '#e3ab45'; cc.stroke(); });
    for (const v of [.56, .64, .72]) button(B, 0, v, .012, '#f6c8d8', LP.p2); B.vline(0, .5, .84, .007, LP.p2); B.hline(.03, .02, '#f6c8d8'); },
  hand: ['#f6f3ec'], glove: { col: '#f6f3ec', cuff: '#dcd6ca', flare: .3 }, boot: { col: '#3a2a22', sole: '#16100c', lace: null },
  EX: { calm: { open: .7, browA: 1, smile: .4, mw: .15 }, surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 }, scared: { wide: 1, browA: 1, browY: .14, browTilt: -.8, smile: -.3, mopen: .5, teeth: 2, mw: .25, sweat: 1 } },
};

const GE = { c1: '#6b7044', c2: '#474b2c' };
export const GENT_FLATCAP = {   // [SHOWMAN slim top, OLD cap] flat grey cap, olive double-breasted coat, red scarf
  name: 'gent_flatcap', base: GE.c1, hairCol: '#3a2c22', brow: '#3a2c22', browMin: 1, mouthY: -.6,
  G: { ...G_MID, th: .35, sh: .35 }, bodyW: 1.1, top: .86, flare: 1.0,
  hat: { e0: .62, h: .3, r0: .9, r1: .8, dome: .42, col: '#8a8d96', colD: '#565962', colL: '#b9bcc6', tilt: -.1, k: .3,
    deco(c, { C, mj, R, Hd }) { const [x, y] = C(.63), d = Hd.fx * .5 + .12; c.beginPath(); c.ellipse(x + mj[0] * R * d, y + mj[1] * R * d - R * .03, R * .72, R * .16, Math.atan2(mj[1], mj[0]), 0, TAU); c.fillStyle = '#4a4d56'; c.fill(); c.lineWidth = Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke(); } },
  hair(Hd) { Hd.side(-1, -.2, .62, .12, '#3a2c22'); Hd.side(1, -.2, .62, .12, '#3a2c22'); nape(Hd, '#3a2c22', -.3); },
  face(c) { c.beginPath(); c.moveTo(-.2, -.42); c.quadraticCurveTo(0, -.31, .2, -.42); c.lineWidth = .1; c.strokeStyle = '#3a2c22'; c.stroke(); },   // short moustache above the mouth
  costume(B) { const c = B.c;
    B.band(0, .16, '#3a3a44'); B.band(.14, 1, GE.c1); B.vline(.22, .14, .8, .01, GE.c2);
    for (const v of [.3, .46, .62]) for (const ph of [-.22, .5]) button(B, ph, v, .019, '#2c2e1c', '#12130a');
    B.band(.84, 1, '#c8323a'); B.poly([[.5, .88], [.78, .88], [.74, .46], [.56, .46]], '#c8323a', '#7a1016', .008); for (const v of [.5, .54]) B.hline(v, .008, '#7a1016', .57, .73);   // scarf with tail
    B.hline(.15, .011, GE.c2); for (const sg of [-1, 1]) B.hline(.36, .011, GE.c2, sg * .8 - .2, sg * .8 + .2); },
  hand: ['#2c2832'], glove: { col: '#3a3a44', cuff: '#2a2a32', flare: .2 }, boot: BOOT_BRN,
  EX: { calm: { open: .6, browA: 1, smile: .15, mw: .12 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 } },
};

const MUST = '#d9a43a';
const smudge = (B, ph, v, r = .04) => B.spot(ph, v, c => { c.beginPath(); c.ellipse(0, 0, r * 1.5, r, .4, 0, TAU); c.fillStyle = 'rgba(92,62,32,.5)'; c.fill(); });
export const WORKER_BIG = {   // [FIREMAN] wide mustard vest on braces, white knotted kerchief on the head, stubble and heavy brows; carries, bangs, puffs
  name: 'worker_big', G: { ...G_STOUT, R: .27, th: .3, sh: .3, TL: .58 }, bodyW: 1.55, top: .88, base: MUST, hairCol: '#f1eee6', brow: '#2a2622', browMin: 1, wp: egg(.42, .7),
  hat: { e0: .66, h: .2, r0: .86, r1: .62, dome: .5, col: '#f4f1ea', colD: '#c3c0cc', colL: '#ffffff', tilt: .05, k: .2,
    deco(c, { C, mj, R, Hd }) { for (const sg of [-1, 1]) { const [x, y] = C(.7); c.beginPath(); c.moveTo(x + mj[0] * R * sg * .78, y + mj[1] * R * sg * .78); c.lineTo(x + mj[0] * R * sg * 1.14, y + mj[1] * R * sg * 1.14 + R * .13); c.lineTo(x + mj[0] * R * sg * 1.06, y + mj[1] * R * sg * 1.06 - R * .13); c.closePath(); c.fillStyle = '#f4f1ea'; c.fill(); c.lineJoin = 'round'; c.lineWidth = Hd.wOut; c.strokeStyle = OUT; c.stroke(); } } },   // knot ends
  hair(Hd) { Hd.side(-1, -.1, .5, .2, '#d9d4c8'); Hd.side(1, -.1, .5, .2, '#d9d4c8'); nape(Hd, '#d9d4c8', -.3); },
  face(c) { c.fillStyle = 'rgba(60,54,70,.55)'; for (let i = 0; i < 17; i++) { const a = Math.PI * (1.1 + i / 16 * .8), r = .6 + (i % 3) * .1; c.beginPath(); c.arc(Math.cos(a) * r, Math.sin(a) * r - .08, .024, 0, TAU); c.fill(); } },   // stubble
  costume(B) { const BR = '#6b4a2a';
    B.band(0, .3, '#5a4634'); B.band(.28, 1, MUST); B.band(.27, .34, '#3a2a1c'); B.spot(0, .305, c => { c.fillStyle = '#e3ab45'; c.fillRect(-.035, -.026, .07, .052); c.lineWidth = .007; c.strokeStyle = '#6b4a12'; c.strokeRect(-.035, -.026, .07, .052); });
    for (const sg of [-1, 1]) { B.vline(sg * .46, .34, 1, .05, BR); button(B, sg * .46, .39, .02); }
    B.curve([[Math.PI - .55, .34], [Math.PI, .66], [Math.PI + .55, 1]], .05, BR); B.curve([[Math.PI + .55, .34], [Math.PI, .66], [Math.PI - .55, 1]], .05, BR);
    B.vline(0, 0, .27, .012, 'rgba(0,0,0,.4)'); smudge(B, .15, .55, .05); smudge(B, -.7, .72, .04); smudge(B, .85, .45, .045); smudge(B, -.2, .16, .04); },
  hand: ['#2c2832'], glove: { col: '#3a2c24', cuff: '#2c211b', flare: .25 }, boot: { col: '#2a2830', sole: '#111', lace: null },
  EX: { calm: { open: .5, lidTilt: .2, browA: 1, browTilt: .3, smile: .05, mw: .13 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 }, puff: { open: .55, browA: 1, browTilt: -.3, browY: .06, smile: 0, mopen: .34, mw: .075, puff: 1, sweat: .5 } },
};
export const WORKER_SMALL = {   // [STOKER] thin and short: green shirt with grey braces, a flat cap far too big, two buck teeth; runs, holds, panics
  name: 'worker_small', G: { ...G_SMALL, TL: .46, th: .28, sh: .28, BW: .17 }, bodyW: .95, base: '#2f6a45', hairCol: '#1b1a20', brow: '#1b1a20', browMin: 1, mouthY: -.5,
  hat: { e0: .47, h: .32, r0: 1.0, r1: .88, dome: .42, col: '#7d828c', colD: '#4f535c', colL: '#aaaeb9', tilt: -.12, k: .2,
    deco(c, { C, mj, R, Hd }) { const [x, y] = C(.48), d = Hd.fx * .5 + .14; c.beginPath(); c.ellipse(x + mj[0] * R * d, y + mj[1] * R * d - R * .04, R * .82, R * .17, Math.atan2(mj[1], mj[0]), 0, TAU); c.fillStyle = '#4f535c'; c.fill(); c.lineWidth = Hd.wOut * 1.1; c.strokeStyle = OUT; c.stroke(); } },
  hair(Hd) { Hd.side(-1, -.3, .5, .17, '#1b1a20'); Hd.side(1, -.3, .5, .17, '#1b1a20'); nape(Hd, '#1b1a20', -.3); },
  face(c, E) { if (E.mopen < .35) { c.fillStyle = '#fbfaf5'; c.strokeStyle = OUT; c.lineWidth = .03; for (const x of [-.075, .005]) { c.beginPath(); c.rect(x + E.mouthX * .09, -.63, .07, .11); c.fill(); c.stroke(); } } },   // two teeth
  costume(B) { const G1 = '#2f6a45', G2 = '#1f4a30';
    B.band(0, .28, '#6b5238'); B.band(.26, 1, G1); B.vline(0, .28, 1, .009, G2); for (const v of [.4, .55, .7]) button(B, .04, v, .014, '#d9d4c4', '#5a5648');
    for (const sg of [-1, 1]) { B.vline(sg * .42, .28, 1, .034, '#8a8d96'); B.poly([[sg * .08, .98], [sg * .34, .98], [sg * .2, .84]], G2, OUT, .006); }
    B.curve([[Math.PI - .5, .28], [Math.PI, .64], [Math.PI + .5, 1]], .034, '#8a8d96'); B.curve([[Math.PI + .5, .28], [Math.PI, .64], [Math.PI - .5, 1]], .034, '#8a8d96');
    B.poly([[.6, .62], [.9, .62], [.88, .48], [.62, .48]], G2, '#5f9a70', .006); B.hline(.27, .011, G2); B.vline(0, 0, .26, .011, 'rgba(0,0,0,.4)');
    smudge(B, -.3, .5, .04); smudge(B, .5, .36, .035); smudge(B, -.8, .8, .03); },
  hand: ['#2c2832'], glove: { col: '#3a3a44', cuff: '#2a2a32', flare: .2 }, boot: { col: '#2a2830', sole: '#111', lace: null },
  EX: { calm: { open: .8, browA: 1, smile: .1, mw: .12 }, scared: { wide: 1, browA: 1, browY: .14, browTilt: -.8, smile: -.3, mopen: .5, teeth: 2, mw: .25, sweat: 1 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.75, mw: .13, sweat: 1 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// PEAKS: camp cook, tunnel worker.  LINE: the quiet engine driver, the cashier
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const CK = { wht: '#fbfaf6', whtD: '#c9cddb', gb: '#f1f4f9', gs: 'rgba(64,104,176,.42)', br: '#5a3620', brl: '#8c5c36', towel: '#c8323a' };
function cookCampCostume(B) {
  const c = B.c, d = Math.PI / 12, dv = .05;
  B.band(0, 1, CK.gb);                                                                                                                              // gingham: blue columns × blue rows
  for (let j = 0; j < 12; j++) { const p = j * 2 * d + .1; B.panel(p - d / 2, p + d / 2, 0, 1, CK.gs, 5); }
  for (let v = .02; v < 1; v += 2 * dv) B.band(v, v + dv, CK.gs);
  B.poly([[-.16, 1], [.16, 1], [0, .9]], '#dde3ee', OUT, .005);
  B.panel(-1.28, 1.28, 0, .58, CK.wht, 24); B.poly([[-.44, .56], [.44, .56], [.38, .85], [-.38, .85]], CK.wht, null);                                    // white apron: skirt, bib
  for (const sg of [-1, 1]) B.vline(sg * 1.28, 0, .58, .007, OUT);
  B.curve([[-.44, .58], [-.38, .85], [.38, .85], [.44, .58]], .006, OUT);
  B.hline(.575, .016, '#e9e6de', 1.2, Math.PI); B.hline(.575, .016, '#e9e6de', -Math.PI, -1.2);                                                       // waist string
  for (const sg of [-1, 1]) B.curve([[sg * .36, .85], [sg * .5, .93], [sg * .62, 1]], .02, CK.wht);                                                   // neck strap
  B.poly([[-.3, .2], [.3, .2], [.28, .36], [-.28, .36]], '#f2f0ea', 'rgba(110,112,130,.7)', .005); c.setLineDash([.009, .006]); B.curve([[-.26, .34], [.26, .34]], .0028, 'rgba(110,112,130,.6)'); c.setLineDash([]);   // pocket
  B.curve([[.12, .34], [.15, .42]], .022, '#8a5a2e');                                                                                                 // wooden spoon in the pocket
  B.poly([[.95, .57], [1.25, .57], [1.22, .3], [.98, .32]], '#f6f4ee', OUT, .005); for (const v of [.36, .4, .5]) B.curve([[.97, v], [1.23, v - .01]], .012, CK.towel);   // tea towel at the belt
  for (let i = 0; i < 5; i++) { const ph = (hash(i * 7.7) - .5) * 1.6, v = .06 + .45 * hash(i * 3.3 + 1); B.spot(ph, v, cc => { cc.beginPath(); cc.ellipse(0, 0, .018 + .012 * hash(i), .012, hash(i * 2) - .5, 0, TAU); cc.fillStyle = 'rgba(140,96,60,.18)'; cc.fill(); }); }   // sauce stains
}
export const COOK_CAMP = {   // [FIREMAN] round and cheerful, tall white toque, brown hair at the ears, rosy cheeks, gingham shirt with a white apron
  name: 'cook_camp', base: CK.gb, hairCol: CK.br, brow: '#3a2216', browMin: 1, eyeY: -.08, mouthY: -.5,
  G: { R: .27, TL: .62, BW: .2, th: .3, sh: .3, ua: .3, fa: .29, shW: .17, shDrop: .17, hipW: .09, foot: .085, ankle: .06, handL: .12, handW: .09, cuffL: .04, shRise: .05, bootK: 1.05 },
  bodyW: 1.75, top: .64, flare: 1.0, wp: egg(.44, .62),
  hat: mkHat({ e0: .55, h: .74, r0: .8, r1: .96, dome: .6, col: CK.wht, colD: CK.whtD, colL: '#ffffff', tilt: .07, k: .17 }, toqueD),
  hair(Hd) { Hd.side(-1, -.28, .42, .17, CK.br); Hd.side(1, -.22, .42, .13, CK.br); nape(Hd, CK.br, -.34, { colL: CK.brl }); },
  face(c) { cheeks(c, .5); },
  costume: cookCampCostume,
  hand: ['#2b2731'], glove: { col: '#2c2832', cuff: '#2c2832', flare: .08 }, boot: BOOT_BLK,
  EX: { calm: { open: .5, browA: 1, browY: .03, smile: .7, mw: .17, mouthX: .2 }, smug: { open: .34, browA: 1, browAsym: .9, browY: .02, smile: .9, mouthX: .95, mw: .15 }, smile: { open: .55, browA: 1, browY: .06, smile: 1, mw: .2 } },
};

const MN = { y: '#e3b52b', yd: '#b88a17', yl: '#f6d867', felt: '#6c4b2e', feltD: '#45301c', feltL: '#93704c' };
function minerCostume(B) {
  const c = B.c;
  B.band(0, 1, MN.y);
  B.vline(.4, .02, .95, .05, 'rgba(255,250,220,.22)'); B.vline(-.75, .02, .9, .03, 'rgba(255,250,220,.16)');                                           // waxed cloth sheen
  B.vline(0, 0, .86, .008, 'rgba(70,46,8,.85)');
  for (const v of [.2, .38, .56, .74]) for (const ph of [-.14, .14]) B.spot(ph, v, cc => { cc.beginPath(); cc.arc(0, 0, .016, 0, TAU); cc.fillStyle = '#3a2a14'; cc.fill(); cc.beginPath(); cc.arc(-.004, .005, .006, 0, TAU); cc.fillStyle = 'rgba(255,230,180,.5)'; cc.fill(); });   // two rows of buttons
  for (const sg of [-1, 1]) { B.poly([[sg * .45, .12], [sg * .85, .12], [sg * .85, .3], [sg * .45, .3]], null, 'rgba(70,46,8,.75)', .006); B.poly([[sg * .43, .27], [sg * .87, .27], [sg * .87, .33], [sg * .43, .33]], MN.yd, OUT, .005); }
  B.poly([[-.62, .86], [.62, .86], [.3, 1], [0, .93], [-.3, 1]], MN.yd, OUT, .006); B.hline(.015, .02, 'rgba(70,46,8,.35)');
  for (let i = 0; i < 7; i++) { const ph = (hash(i * 9.1) - .5) * 2.6, v = .04 + .5 * hash(i * 4.3 + 2); B.spot(ph, v, cc => { cc.beginPath(); cc.ellipse(0, 0, .03 + .02 * hash(i), .014, hash(i * 3) - .5, 0, TAU); cc.fillStyle = 'rgba(96,66,40,.3)'; cc.fill(); }); }   // clay
}
export const WORKER_MINER = {   // [STOKER] small and stocky: brown felt miner's hat with a brass carbide lamp, yellow waxed coat with a collar and two rows of buttons, clay smudges
  name: 'worker_miner', base: MN.y, hairCol: '#2a1c12', brow: '#2a1c12', browMin: 1, eyeY: -.12, mouthY: -.52,
  G: { R: .26, TL: .5, BW: .18, th: .26, sh: .26, ua: .25, fa: .24, shW: .14, shDrop: .14, hipW: .075, foot: .075, ankle: .055, handL: .11, handW: .085, cuffL: .04, shRise: .045, bootK: .95 },
  bodyW: 1.45, top: .8, flare: 1.1,
  hat: { e0: .5, h: .38, r0: .86, r1: .78, dome: .5, brim: 1.42, brimCol: '#5f4229', brimLine: 'rgba(30,18,8,.5)', band: '#3a2616', bandH: .1, col: MN.felt, colD: MN.feltD, colL: MN.feltL, tilt: -.05, k: .2, deco: (c, A) => lampD(c, A, hatFrame(A, WORKER_MINER.hat, c), WORKER_MINER.hat, {}) },
  hair(Hd) { Hd.side(-1, -.15, .3, .1, '#2a1c12'); Hd.side(1, -.15, .3, .08, '#2a1c12'); },
  face(c) { const g = c.createRadialGradient(.45, -.35, 0, .45, -.35, .17); g.addColorStop(0, 'rgba(80,62,50,.4)'); g.addColorStop(1, 'rgba(80,62,50,0)'); c.beginPath(); c.ellipse(.45, -.35, .17, .11, .2, 0, TAU); c.fillStyle = g; c.fill(); },   // clay smudge
  costume: minerCostume,
  hand: ['#3a2c24'], glove: { col: '#3a2c24', cuff: '#2c211b', flare: .25 }, boot: { col: '#1f1d22', sole: '#0f0e12', lace: null },
  EX: { calm: { open: .55, lidTilt: .45, browA: 1, browTilt: .5, browY: -.03, smile: -.3, mw: .1 }, smile: { open: .5, browA: 1, smile: .6, mw: .14 }, effort: { open: .4, lidTilt: .55, squint: .3, browA: 1, browTilt: .7, smile: -.2, mopen: .42, teeth: 2, mw: .23, sweat: .6 } },
};

// quiet engine driver: soft navy cap with a leather band and brass goggles pushed up, sand-coloured dotted scarf, cream shirt, denim bib overalls with brass buckles
const QD = { n: '#35426f', nd: '#1e2540', nl: '#5a6ba3', lea: '#74502f', lead: '#4a3119', den: '#4f7ab8', dend: '#33528a', sh: '#f3e8cc', sc: '#e2bb62', scd: '#a97c2c', hair: '#4b3729' };
function goggleCapD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, lw = A.Hd.wOut;
  c.save(); for (const s of [-1.1, 0, 1.1]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; poly(c, Array.from({ length: 11 }, (_, i) => F.S(.4 + .6 * i / 10, a))); c.lineWidth = R * .03; c.strokeStyle = 'rgba(190,205,255,.4)'; c.stroke(); }
  F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .34); c.fill(); c.restore();
  const b0 = oo.e0 + .02, b1 = oo.e0 + .2; F.ring(b0, b1, 1.04); c.fillStyle = QD.lea; c.fill(); c.save(); F.ring(b0, b1, 1.04); c.clip(); c.fillStyle = F.shade(b0, 1.2, .36); c.fill();
  c.setLineDash([R * .06, R * .045]); F.arc((b0 + b1) / 2, 1.04); c.lineWidth = R * .02; c.strokeStyle = '#e9d2a4'; c.stroke(); c.setLineDash([]); c.restore(); F.ring(b0, b1, 1.04); c.lineWidth = lw * .9; c.strokeStyle = OUT; c.stroke();
  const [bx, by] = F.P(0, e1 + oo.r1 * (oo.dome || 0)); c.beginPath(); c.arc(bx, by, R * .06, 0, TAU); c.fillStyle = QD.nd; c.fill(); c.lineWidth = lw * .6; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; visor(c, F, QD.n, .6, .13, 'rgba(200,215,255,.6)');
  const yy = (b0 + b1) / 2 + .02 - F.kk * .9, K = F.kx;                                                                                               // two brass goggles on the band
  for (const sg of [-1, 1]) { const [gx, gy] = F.P(sg * .4 * K + .5 * F.fx, yy), rr = R * .22;
    c.beginPath(); c.ellipse(gx, gy, rr * K, rr, F.ang, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.ellipse(gx, gy, rr * .66 * K, rr * .66, F.ang, 0, TAU); c.fillStyle = '#6f93a0'; c.fill(); c.lineWidth = lw * .55; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
    c.beginPath(); c.ellipse(gx - rr * .22 * K, gy + rr * .22, rr * .2 * K, rr * .13, F.ang - .5, 0, TAU); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); }
  c.restore();
}
function quietCostume(B) {
  const c = B.c;
  B.band(0, 1, QD.sh);
  B.band(0, .5, QD.den); B.panel(-.55, .55, .48, .86, QD.den, 10); B.poly([[-.55, .5], [.55, .5], [.55, .86], [-.55, .86]], null, QD.dend, .008);               // bib overalls
  for (const sg of [-1, 1]) { B.panel(sg * .5 - .08, sg * .5 + .08, .84, 1, QD.den, 4); B.vline(sg * .5, .84, 1, .005, 'rgba(232,242,255,.5)'); }
  B.panel(Math.PI - .38, Math.PI - .2, .48, 1, QD.den, 3); B.panel(Math.PI + .2, Math.PI + .38, .48, 1, QD.den, 3);
  for (const sg of [-1, 1]) B.spot(sg * .5, .83, cc => { cc.fillStyle = BRASS; cc.fillRect(-.025, -.022, .05, .044); cc.lineWidth = .005; cc.strokeStyle = OUT; cc.strokeRect(-.025, -.022, .05, .044); });   // brass buckles
  B.vline(.03, 0, .46, .01, QD.dend); B.poly([[-.3, .5], [.3, .5], [.28, .68], [-.28, .68]], 'rgba(34,56,110,.34)', QD.dend, .006);
  B.spot(-.2, .6, cc => { cc.fillStyle = '#f1c232'; cc.fillRect(-.007, -.03, .014, .075); cc.lineWidth = .004; cc.strokeStyle = OUT; cc.strokeRect(-.007, -.03, .014, .075); });   // pencil in the bib pocket
  B.curve([[.45, .8], [.5, .6], [.3, .58]], .012, BRASSD);                                                                                           // watch chain
  B.spot(-.62, .26, cc => { cc.fillStyle = '#6d95cf'; cc.fillRect(-.04, -.04, .08, .08); cc.lineWidth = .006; cc.strokeStyle = QD.dend; cc.strokeRect(-.04, -.04, .08, .08); });   // patch
  B.band(.86, 1, QD.sc); for (let j = 0, v = .9; v < .99; v += .05, j++) for (let p = -3; p < 3.1; p += .18) B.spot(p + (j % 2) * .09, v, cc => { cc.beginPath(); cc.arc(0, 0, .007, 0, TAU); cc.fillStyle = '#fff8e2'; cc.fill(); });   // scarf with dots
  B.hline(.86, .006, QD.scd); B.poly([[.08, .88], [.2, .88], [.17, .7], [.07, .72]], QD.sc, QD.scd, .006);
}
export const DRIVER_QUIET = {   // [OLD] small and quiet: half-closed lids, a calm smirk
  name: 'driver_quiet', base: QD.sh, hairCol: QD.hair, brow: '#3a2a20', browMin: 1, mouthY: -.56,
  G: { ...G_SMALL, TL: .56, th: .3, sh: .3 }, bodyW: 1.22, top: .84, flare: 1.04,
  hat: mkHat({ e0: .5, h: .34, r0: 1.04, r1: .94, dome: .55, col: QD.n, colD: QD.nd, colL: QD.nl, tilt: .04, k: .2 }, goggleCapD),
  hair(Hd) { Hd.side(-1, -.35, .45, .2, QD.hair); Hd.side(1, -.35, .45, .2, QD.hair); nape(Hd, QD.hair, -.3); },
  costume: quietCostume,
  hand: ['#2c2832'], glove: { col: '#8a6a48', cuff: QD.lead, flare: .22 }, boot: BOOT_BRN,
  EX: { calm: { open: .46, lidTilt: .1, browA: 0, smile: .45, mouthX: .6, mw: .14 }, smug: { open: .4, browA: 1, browAsym: .9, smile: .8, mouthX: .9, mw: .15 }, surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 }, deadpan: { open: .4, smile: 0, mw: .1 } },
};

// cashier: green eyeshade, round glasses, dotted waistcoat over a white shirt, dark green tie
const CS = { vest: '#8a6238', vestD: '#5a3c1e', vestL: '#b58a55', grn: '#3f9a5c', grnD: '#235c36', grey: '#aaa598' };
function cashierCostume(B) {
  const c = B.c;
  trousers(B, .27, '#2c2a35');
  B.band(.25, 1, '#f7f4ec');                                                                                                                        // shirt
  B.panel(-1.1, 1.1, .27, .96, CS.vest, 14); for (const sg of [-1, 1]) B.poly([[sg * .07, 1], [sg * .5, .96], [sg * .62, .3], [sg * .24, .26]], CS.vest, null);
  for (let j = 0, v = .32; v < .94; v += .06, j++) for (let p = -1.1 + (j % 2) * .09; p < 1.1; p += .18) B.spot(p, v, cc => { cc.beginPath(); cc.arc(0, 0, .006, 0, TAU); cc.fillStyle = 'rgba(255,226,170,.5)'; cc.fill(); });   // dotted waistcoat
  for (const sg of [-1, 1]) { B.vline(sg * 1.1, .27, .95, .008, CS.vestD); B.poly([[sg * .07, .98], [sg * .08, .3], [sg * .02, .26], [sg * .0, .98]], '#f7f4ec', null); }
  B.poly([[-.03, .94], [.04, .94], [.05, .5], [.01, .44], [-.03, .5]], '#27382f', OUT, .005);                                                         // tie
  for (const v of [.52, .42, .34]) button(B, .09, v, .015, '#e3ab45', '#8f6222');
  for (const sg of [-1, 1]) B.poly([[sg * .36, .46], [sg * .62, .46], [sg * .62, .5], [sg * .36, .5]], CS.vestD, OUT, .004);                          // slit pockets
  B.curve([[.2, .44], [.4, .4], [.62, .47]], .012, BRASSD);                                                                                           // watch chain
}
const eyeshade = Hd => { if (Hd.back > .7) return; Hd.frame(c => { const fx = Hd.fx * .15;
  c.beginPath(); c.moveTo(-1.02 + fx, .42); c.quadraticCurveTo(fx * 2, 1.5, 1.02 + fx, .42); c.quadraticCurveTo(fx, .7, -1.02 + fx, .42); c.closePath(); c.fillStyle = 'rgba(63,154,92,.82)'; c.fill(); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.moveTo(-1.0 + fx, .42); c.quadraticCurveTo(fx, .72, 1.0 + fx, .42); c.lineWidth = .16; c.lineCap = 'round'; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .09; c.strokeStyle = CS.grn; c.stroke();
  c.beginPath(); c.moveTo(-.6 + fx, .75); c.quadraticCurveTo(fx, 1.05, .5 + fx, .85); c.lineWidth = .04; c.strokeStyle = 'rgba(190,245,205,.6)'; c.stroke(); }); };
export const CASHIER = {
  name: 'cashier', base: '#f7f4ec', hairCol: CS.grey, brow: '#6a665c', browMin: 1, mouthY: -.58,
  hair(Hd) { Hd.side(-1, -.3, .5, .2, CS.grey); Hd.side(1, -.3, .5, .2, CS.grey); nape(Hd, CS.grey, -.3); },
  hairTop: eyeshade,
  G: { ...G_SLIM, TL: .6 }, bodyW: 1.12, top: .84, flare: 1.0,
  face(c) { spectacles(c, CASHIER, { kind: 'round', col: '#2c2e36', lw: .04, r: .21 }); },
  costume: cashierCostume,
  hand: ['#2c2832'], glove: { col: '#f6f3ec', cuff: '#dcd6ca', flare: .2 }, boot: SHOE_BLK,
  EX: { calm: { open: .62, browA: 1, smile: .1, mw: .12 }, smile: { open: .55, browA: 1, smile: .85, mw: .17 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// OFFICE: modern office people. One factory builds them: officePerson(spec) with a garment, hair, face extras and trousers / skirt.
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const JEANS = '#3a4a66', JEANSD = '#22304a';
// garments painted on the body cylinder; spec = { g, col, inner, tie, strings, check, pearls, lanyard, loose, rolled, pants: { col, jeans }, skirt }
const GARMENT = {
  leather(B, s) { const c = B.c;   // black leather jacket with a zip and a stand-up collar over a black tee
    B.band(0, 1, s.col); B.poly([[-.1, 1], [.1, 1], [.04, .6], [-.04, .6]], s.inner || '#121214', null);
    B.vline(.02, 0, .76, .012, 'rgba(0,0,0,.7)'); B.vline(.05, .1, .74, .004, 'rgba(210,214,220,.6)');
    for (const sg of [-1, 1]) { B.poly([[sg * .07, .62], [sg * .34, .8], [sg * .4, .99], [sg * .1, .99]], '#3b373b', OUT, .007); B.vline(sg * .62, .1, .3, .008, 'rgba(210,214,220,.55)'); }
    B.band(.34, .38, '#3b373b'); B.hline(.34, .005, 'rgba(0,0,0,.6)'); B.hline(.38, .005, 'rgba(200,200,210,.3)');
    B.vline(.6, .1, .96, .05, 'rgba(255,255,255,.1)'); },
  suit(B, s) { const c = B.c;   // two-button suit jacket, white shirt in a V, tie, lapels, pocket square
    B.band(0, 1, s.col); B.vline(Math.PI, .05, .85, .006, 'rgba(0,0,0,.25)');
    B.poly([[-.11, 1], [.11, 1], [.02, .38], [-.02, .38]], s.inner || '#f3f1ea', 'rgba(60,50,40,.35)', .005);
    if (s.tie) B.poly([[-.035, .92], [.04, .92], [.055, .46], [.01, .4], [-.03, .46]], s.tie, OUT, .005);
    for (const sg of [-1, 1]) B.poly([[sg * .07, .4], [sg * .34, .64], [sg * .46, .99], [sg * .14, .99]], 'rgba(255,255,255,.14)', OUT, .007);
    for (const v of [.32, .2]) button(B, .1, v, .017, '#1d1c1f', '#555');
    B.poly([[-.56, .56], [-.4, .56], [-.42, .62], [-.5, .59], [-.55, .63]], '#fbf8f0', OUT, .004); flapPocket(B, .62, .22, .14, .08, s.col, 'rgba(0,0,0,.4)'); flapPocket(B, -.62, .22, .14, .08, s.col, 'rgba(0,0,0,.4)'); },
  blazer(B, s) { const c = B.c;   // fitted blazer over a top, optional pearl necklace
    B.band(0, 1, s.col); B.poly([[-.14, 1], [.14, 1], [.03, .36], [-.03, .36]], s.inner || '#efe6d2', 'rgba(60,50,40,.3)', .005);
    for (const sg of [-1, 1]) B.poly([[sg * .07, .38], [sg * .34, .62], [sg * .46, .99], [sg * .15, .99]], 'rgba(255,255,255,.12)', OUT, .007);
    for (const v of [.34, .22]) button(B, .1, v, .016, '#1d1c1f', '#777'); B.hline(.04, .006, 'rgba(0,0,0,.3)');
    if (s.pearls) { const P = []; for (let i = 0; i <= 12; i++) { const a = -.5 + i / 12, ph = a * 1.1; P.push([ph, .86 - .22 * Math.cos(a * 3)]); } pearls(B, P, .015); } },
  hoodie(B, s) { const c = B.c;   // hoodie: bunched hood at the neck, drawstrings, kangaroo pocket
    B.band(0, 1, s.col); B.band(.8, 1, 'rgba(0,0,0,.16)'); B.hline(.8, .01, 'rgba(0,0,0,.4)');
    for (const sg of [-1, 1]) { B.curve([[sg * .09, .8], [sg * .1, .62], [sg * .09, .5]], .014, s.strings || '#ddd'); B.spot(sg * .09, .5, cc => { cc.fillStyle = s.strings || '#ddd'; cc.fillRect(-.007, -.03, .014, .04); }); }
    B.poly([[-.5, .32], [.5, .32], [.4, .08], [-.4, .08]], 'rgba(0,0,0,.14)', 'rgba(0,0,0,.45)', .007); B.hline(.05, .01, 'rgba(0,0,0,.35)'); B.hline(.28, .005, 'rgba(255,255,255,.14)'); },
  cardigan(B, s) { const c = B.c;   // open cardigan over a light tee, buttons, two pockets
    B.band(0, 1, s.col); B.poly([[-.13, 1], [.13, 1], [.1, .12], [-.1, .12]], s.inner || '#f4f1ea', 'rgba(0,0,0,.2)', .006);
    B.vline(-.13, .12, .98, .012, 'rgba(0,0,0,.28)'); B.vline(.13, .12, .98, .012, 'rgba(0,0,0,.28)'); ribs(B, -3.1, 3.1, .02, .12, .05, .004, 'rgba(0,0,0,.28)');
    for (const v of [.78, .62, .46, .3]) button(B, -.18, v, .014, '#fff3d0', '#8a6a1a'); patchPocket(B, .58, .26, .14, .1, s.col, 'rgba(0,0,0,.4)'); patchPocket(B, -.58, .26, .14, .1, s.col, 'rgba(0,0,0,.4)'); },
  shirt(B, s) { const c = B.c;   // shirt (plain, or checked), collar, buttons; loose = tie hanging loose, rolled = rolled sleeve cuffs
    B.band(0, 1, s.col);
    if (s.check) { for (let p = -3.1; p < 3.15; p += .26) B.vline(p, 0, 1, .026, s.check + '66'); for (let v = .06; v < 1; v += .12) B.band(v, v + .05, s.check + '66'); }
    B.vline(.03, 0, .86, .008, 'rgba(0,0,0,.3)'); for (const v of [.7, .54, .38, .22]) button(B, .06, v, .013, '#fbf8f2', 'rgba(0,0,0,.35)');
    for (const sg of [-1, 1]) B.poly([[sg * .03, .84], [sg * .36, .94], [sg * .26, 1], [sg * .02, 1]], s.col, OUT, .007);
    if (s.tie) B.poly([[-.03, .86], [.05, .86], [.06, s.loose ? .3 : .42], [.01, s.loose ? .24 : .36], [-.03, s.loose ? .3 : .42]], s.tie, OUT, .005);
    patchPocket(B, -.6, .62, .13, .1, s.col, 'rgba(0,0,0,.35)'); },
  blouse(B, s) { const c = B.c;   // soft blouse with a pointed collar and a few pleats
    B.band(0, 1, s.col); for (const ph of [-.5, -.25, .3, .55]) B.vline(ph, .3, .9, .006, 'rgba(0,0,0,.14)');
    B.vline(.03, 0, .84, .007, 'rgba(0,0,0,.25)'); for (const v of [.7, .52, .36]) button(B, .06, v, .012, '#fbf8f2', 'rgba(0,0,0,.3)');
    for (const sg of [-1, 1]) B.poly([[sg * .03, .78], [sg * .36, .9], [sg * .24, 1], [sg * .02, 1]], '#f7f9fc', OUT, .007); },
  polo(B, s) { const c = B.c;   // polo shirt: collar, short placket with two buttons
    B.band(0, 1, s.col); B.vline(.03, .55, .88, .01, s.colD || 'rgba(0,0,0,.3)'); for (const v of [.82, .7]) button(B, .06, v, .013, '#fbf8f2', 'rgba(0,0,0,.3)');
    for (const sg of [-1, 1]) B.poly([[sg * .03, .86], [sg * .36, .92], [sg * .3, 1], [sg * .02, 1]], s.colD || s.col, OUT, .007); B.hline(.05, .006, 'rgba(0,0,0,.25)'); },
  turtle(B, s) { const c = B.c;   // roll-neck
    B.band(0, 1, s.col); B.band(.82, 1, 'rgba(255,255,255,.08)'); B.hline(.82, .01, 'rgba(0,0,0,.3)'); B.hline(.9, .006, 'rgba(0,0,0,.2)'); ribs(B, -3.1, 3.1, .02, .1, .05, .004, 'rgba(0,0,0,.25)'); B.hline(.1, .006, 'rgba(0,0,0,.25)'); },
  overalls(B, s) { const c = B.c;   // bib overalls over a cream tee
    B.band(0, 1, s.inner || '#d9d2c2'); B.band(0, .5, s.col); B.panel(-.55, .55, .48, .84, s.col, 10); B.poly([[-.55, .5], [.55, .5], [.55, .84], [-.55, .84]], null, 'rgba(0,0,0,.4)', .008);
    for (const sg of [-1, 1]) { B.panel(sg * .5 - .09, sg * .5 + .09, .82, 1, s.col, 4); button(B, sg * .5, .81, .02, '#e3ab45', '#8f6222'); }
    B.panel(Math.PI - .4, Math.PI - .2, .48, 1, s.col, 3); B.panel(Math.PI + .2, Math.PI + .4, .48, 1, s.col, 3); B.poly([[-.2, .56], [.2, .56], [.2, .7], [-.2, .7]], 'rgba(255,255,255,.12)', 'rgba(0,0,0,.4)', .006); B.vline(.03, 0, .46, .01, 'rgba(0,0,0,.35)'); },
  labcoat(B, s) { const c = B.c;   // long white coat with a collar, buttons and a breast pocket
    B.band(0, 1, s.col); B.vline(.03, 0, .86, .01, 'rgba(60,54,96,.5)'); for (const v of [.76, .6, .44, .28, .12]) button(B, .06, v, .016, '#e9e8f0', 'rgba(60,54,96,.5)');
    for (const sg of [-1, 1]) B.poly([[sg * .04, .8], [sg * .38, .92], [sg * .3, 1], [sg * .03, 1]], s.col, 'rgba(44,40,62,.6)', .008);
    patchPocket(B, -.55, .58, .14, .1, s.col, 'rgba(44,40,62,.4)'); patchPocket(B, .6, .24, .16, .12, s.col, 'rgba(44,40,62,.4)'); },
};
function officeCostume(s) { return B => {
  const c = B.c, p = s.pants || {};
  GARMENT[s.g](B, s);
  if (s.skirt) { B.band(0, .3, s.skirt.col); B.vline(0, 0, .3, .006, 'rgba(0,0,0,.3)'); B.hline(.3, .008, 'rgba(0,0,0,.35)'); }
  else if (p.col) { B.band(0, .17, p.col); B.hline(.17, .008, 'rgba(0,0,0,.3)'); B.vline(0, 0, .16, .008, 'rgba(0,0,0,.3)'); if (p.jeans) { c.setLineDash([.01, .008]); B.vline(.4, 0, .16, .004, 'rgba(255,225,160,.7)'); B.vline(-.4, 0, .16, .004, 'rgba(255,225,160,.7)'); c.setLineDash([]); } }
  if (s.lanyard) { B.curve([[-.28, 1], [-.1, .66], [0, .5], [.1, .66], [.28, 1]], .014, '#e6e8ee'); B.spot(0, .48, cc => { cc.fillStyle = '#f6f6f2'; cc.fillRect(-.04, -.05, .08, .1); cc.lineWidth = .006; cc.strokeStyle = OUT; cc.strokeRect(-.04, -.05, .08, .1); cc.fillStyle = s.colD || '#7aa7d6'; cc.fillRect(-.03, -.04, .06, .03); }); }   // blank badge on a strap
}; }
// a person: spec = { name, style, hair [col, light], gl (round | rect | undefined), glCol, tache, beard, stubble, cap, ears, G, bodyW, flare, shoe, EX …, + the garment fields }
function officePerson(s) {
  const H = s.hair, base = hairDo(s.style, H[0], H[1], { hl: s.hl, extra: Hd => { if (s.style === 'baldside') shine(Hd); if (s.beard) beard(s.beard, H[0], H[2])(Hd); if (s.ears) phones(Hd, { kind: 'over', col: '#c9a02a', cup: s.ears }); } });
  const d = { name: s.name, base: s.col, brow: H[2] || H[0], browMin: 1, mouthY: s.beard || s.tache ? -.6 : -.54,
    G: s.G || { ...G_MID, TL: .6 }, bodyW: s.bodyW || 1.24, top: s.top || .86, flare: s.flare || 1.02,
    ...base, costume: officeCostume(s),
    hand: ['#2c2832'], glove: { col: s.glove || '#2c2832', cuff: s.col, flare: .1 }, boot: s.shoe || SHOE_BLK,
    EX: { calm: { open: .62, browA: 1, smile: .25, mw: .13 }, smile: { open: .55, browA: 1, smile: .9, mw: .19 }, surprise: { wide: 1, browA: 1, browY: .16, browTilt: -.15, smile: 0, mopen: .6, mw: .1 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 }, angry: { open: .7, lidTilt: .95, browA: 1, browTilt: .95, browY: -.07, smile: -.85, mw: .15 }, ...(s.EX || {}) } };
  if (s.cap) d.hat = mkHat({ e0: .5, h: .32, r0: 1.0, r1: .9, dome: .55, col: s.cap, colD: '#1d3a6b', colL: '#5a8ad0', tilt: .05, k: .2 }, capD, { seam: 'rgba(255,255,255,.3)', stitch: 1, visor: s.cap });
  if (s.cap) { d.hair = Hd => { Hd.side(-1, -.35, .5, .2, H[0]); Hd.side(1, -.35, .5, .2, H[0]); nape(Hd, H[0], -.3); }; d.hairTop = Hd => { if (s.beard) beard(s.beard, H[0], H[2])(Hd); if (s.ears) phones(Hd, { kind: 'over', col: '#c9a02a', cup: s.ears }); }; }
  const kinds = [s.gl && (c => spectacles(c, d, { kind: s.gl, col: s.glCol || '#2c2e36', lw: .045, r: s.gl === 'rect' ? .22 : .2 })), s.tache && ((c, E) => tache(s.tache.k || 'walrus', s.tache.col, s.tache.colD || 'rgba(0,0,0,.3)', false, s.tache.s || 1)(c, E)), s.stubble && stubble, s.cheeks && (c => cheeks(c, .3))].filter(Boolean);
  if (kinds.length) d.face = (c, E) => { for (const f of kinds) f(c, E); };
  return d;
}
const SPECS = {
  exec_leather: { name: 'exec_leather', style: 'swept', hair: ['#a3a4aa', '#e8e9ec', '#5b5c63'], g: 'leather', col: '#2e2b2e', inner: '#121214', pants: { col: '#2d3449', jeans: 1 }, shoe: BOOT_BLK, bodyW: 1.3,
    EX: { calm: { open: .5, browA: 1, smile: .1, mw: .12 }, smug: { open: .42, browA: 1, browAsym: .9, smile: .8, mouthX: .9, mw: .15 } } },
  chairman: { name: 'chairman', style: 'baldside', hair: ['#e4e1da', '#ffffff', '#9b978f'], g: 'suit', col: '#28324c', inner: '#f3f1ea', tie: '#a8322b', pants: { col: '#28324c' }, gl: 'rect', tache: { col: '#d9d5cc', colD: '#9b978f', k: 'full' }, shoe: SHOE_BLK, bodyW: 1.34, top: .8, G: { ...G_BARREL, TL: .6 } },
  director_f: { name: 'director_f', style: 'bob', hair: ['#c9c6c0', '#f2f0ea', '#8a8780'], g: 'blazer', col: '#3b3d44', inner: '#efe6d2', pearls: 1, skirt: { col: '#3b3d44' }, shoe: SHOE_BLK, bodyW: 1.18, flare: 1.24, G: { ...G_SLIM } },
  director_m: { name: 'director_m', style: 'parted', hair: ['#6b4a2f', '#9a7351', '#3e2a1a'], beard: 'short', g: 'suit', col: '#6e737c', inner: '#dbe7f3', tie: '#2f5fa8', pants: { col: '#6e737c' }, shoe: SHOE_BLK },
  director_bun: { name: 'director_bun', style: 'bun', hair: ['#2b2421', '#5a4c44', '#120e0c'], g: 'blazer', col: '#7d2a35', inner: '#1d1c1f', pants: { col: '#25242a' }, shoe: SHOE_BLK, bodyW: 1.2, G: { ...G_SLIM } },
  staff_hoodie: { name: 'staff_hoodie', style: 'short', hair: ['#7a5233', '#a77a52', '#462d1a'], g: 'hoodie', col: '#3d4452', strings: '#58a64a', pants: { col: JEANS, jeans: 1 }, shoe: SNEAK, lanyard: 1, colD: '#7aa7d6' },
  staff_cardigan: { name: 'staff_cardigan', style: 'curly', hair: ['#a4512b', '#d58556', '#6a2f15'], g: 'cardigan', col: '#d9a23a', inner: '#f4f1ea', pants: { col: JEANS, jeans: 1 }, shoe: SNEAK, lanyard: 1, bodyW: 1.22, G: { ...G_SLIM } },
  staff_check: { name: 'staff_check', style: 'curly', hair: ['#2a2420', '#56493f', '#0f0c0a'], gl: 'round', g: 'shirt', col: '#b8423a', check: '#7c2620', pants: { col: '#4a5a72', jeans: 1 }, shoe: SNEAK, lanyard: 1 },
  staff_blouse: { name: 'staff_blouse', style: 'longhair', hair: ['#231d1a', '#4f433c', '#0c0908'], g: 'blouse', col: '#9fc0de', skirt: { col: '#2b3550' }, shoe: SHOE_BLK, lanyard: 1, bodyW: 1.18, flare: 1.22, G: { ...G_SLIM } },
  staff_polo: { name: 'staff_polo', style: 'buzz', hair: ['#4a3a2e', '#6f5a49', '#2a2018'], g: 'polo', col: '#58a64a', colD: '#3f7d2e', pants: { col: '#b9a888' }, shoe: SNEAK },
  staff_turtle: { name: 'staff_turtle', style: 'pixie', hair: ['#e0c27a', '#f6e2a8', '#a8873e'], g: 'turtle', col: '#2f7d7a', pants: { col: '#2a2a30' }, shoe: SNEAK, lanyard: 1, colD: '#e6e8ee', bodyW: 1.18, G: { ...G_SLIM } },
  journalist: { name: 'journalist', style: 'parted', hair: ['#3a2b22', '#6a5242', '#1d140f'], tache: { col: '#3a2b22', k: 'full' }, g: 'shirt', col: '#f2efe6', tie: '#5b6f8f', loose: 1, pants: { col: '#55524c' }, shoe: SHOE_BLK,
    EX: { calm: { open: .5, lidTilt: .1, browA: 1, smile: .1, mw: .12 }, smug: { open: .42, browA: 1, browAsym: .9, smile: .8, mouthX: .9, mw: .15 } } },
  editor: { name: 'editor', style: 'bob', hair: ['#1f1b1a', '#4a403b', '#0a0808'], gl: 'rect', g: 'turtle', col: '#1f1e22', pants: { col: '#3b3a40' }, shoe: SHOE_BLK, bodyW: 1.16, G: { ...G_SLIM } },
  printer: { name: 'printer', style: 'short', hair: ['#5a4030', '#86644a', '#30210f'], cap: '#2f5fa8', ears: '#e2b23a', stubble: 1, g: 'overalls', col: '#3f5f8f', inner: '#d9d2c2', shoe: { col: '#3a2c22', sole: '#16100c', lace: '#d9c09a' }, bodyW: 1.34, G: { ...G_STOUT, R: .26, TL: .6, th: .31, sh: .31 } },
};
export const EXEC_LEATHER = officePerson(SPECS.exec_leather), CHAIRMAN = officePerson(SPECS.chairman), DIRECTOR_F = officePerson(SPECS.director_f), DIRECTOR_M = officePerson(SPECS.director_m), DIRECTOR_BUN = officePerson(SPECS.director_bun);
export const STAFF_HOODIE = officePerson(SPECS.staff_hoodie), STAFF_CARDIGAN = officePerson(SPECS.staff_cardigan), STAFF_CHECK = officePerson(SPECS.staff_check), STAFF_BLOUSE = officePerson(SPECS.staff_blouse), STAFF_POLO = officePerson(SPECS.staff_polo), STAFF_TURTLE = officePerson(SPECS.staff_turtle);
export const JOURNALIST = officePerson(SPECS.journalist), EDITOR = officePerson(SPECS.editor), PRINTER = officePerson(SPECS.printer);

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// CAVE: the dentist.  WINTER: the farmer in his civilian sweater
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const DN = { h: '#7b6c5d', hl: '#a89a88', hd: '#463c34', st: '#8f8982', std: '#57524d', coat: '#f8f6f1', pants: '#4e4d55' };
// head mirror: dark band across the forehead and a round silver mirror on a joint
const headMirror = Hd => { if (Hd.back > .6) return; Hd.frame(c => { const fx = Hd.fx * .2, bx = fx + .08, by = .68;
  c.beginPath(); c.moveTo(-1.0 + fx, .3); c.quadraticCurveTo(fx, .98, 1.0 + fx, .3); c.lineCap = 'round'; c.lineWidth = .17; c.strokeStyle = OUT; c.stroke(); c.lineWidth = .1; c.strokeStyle = '#2d2c33'; c.stroke();
  c.beginPath(); c.moveTo(fx, .74); c.lineTo(bx, by + .12); c.lineWidth = .1; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.ellipse(bx, by + .3, .29, .27, 0, 0, TAU); c.fillStyle = '#c9d0d8'; c.fill(); c.lineWidth = .08; c.strokeStyle = OUT; c.stroke();
  const g = c.createRadialGradient(bx - .08, by + .38, .02, bx, by + .3, .27); g.addColorStop(0, '#f7f9fc'); g.addColorStop(.6, '#cfd6de'); g.addColorStop(1, '#98a2b1'); c.beginPath(); c.ellipse(bx, by + .3, .22, .2, 0, 0, TAU); c.fillStyle = g; c.fill();
  c.beginPath(); c.arc(bx, by + .3, .14, 2.3, 3.6); c.lineWidth = .04; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); c.beginPath(); c.arc(bx, by + .3, .035, 0, TAU); c.fillStyle = '#25252b'; c.fill(); }); };
function dentistCostume(B) {
  const c = B.c;
  B.band(0, .2, DN.pants); B.vline(0, 0, .2, .008, 'rgba(0,0,0,.4)');
  B.band(.18, 1, DN.coat); B.vline(.03, .2, .9, .012, 'rgba(44,40,62,.6)'); for (const v of [.78, .62, .46, .3]) button(B, .06, v, .018, '#e9e8f0', 'rgba(44,40,62,.55)');
  for (const sg of [-1, 1]) B.poly([[sg * .04, .8], [sg * .4, .94], [sg * .32, 1], [sg * .03, 1]], DN.coat, 'rgba(44,40,62,.6)', .008);
  for (const ph of [-1.1, -.55, .6, 1.1]) B.vline(ph, .22, .8, .007, 'rgba(60,54,96,.2)');
  patchPocket(B, .62, .3, .15, .1, DN.coat, 'rgba(44,40,62,.4)'); B.hline(.19, .008, 'rgba(44,40,62,.4)');
}
export const DENTIST = {   // [ENGINEER coat] wild grey hair in spikes, a head mirror, bushy grey moustache, white coat over dark trousers
  name: 'dentist', base: DN.coat, hairCol: DN.h, brow: DN.hd, browMin: 1, mouthY: -.64, faceY: -.02,
  G: { ...G_MID, TL: .62 }, bodyW: 1.24, top: .86, flare: 1.02,
  hair(Hd) { Hd.side(-1, -.3, .5, .2, DN.h); Hd.side(1, -.3, .5, .2, DN.h); },
  hairTop(Hd) { blob(Hd, TOPS.wild, DN.h, [[-.6, 1.0, .3, 1.1], [-.1, .9, .5, 1.05]], DN.hl); headMirror(Hd); },
  face(c, E) { tache('droop', DN.st, DN.std, false, 1.15)(c, E); },
  costume: dentistCostume,
  hand: ['#2c2832'], glove: { col: '#f6f3ec', cuff: DN.coat, flare: .15 }, boot: BOOT_BLK,
  EX: { calm: { open: .6, browA: 1, smile: .1, mw: .12 }, yell: { open: .9, lidTilt: .6, browA: 1, browTilt: .8, browY: -.04, smile: -.2, mopen: 1, teeth: 1, tongue: 1, mw: .27 }, scared: { wide: 1, browA: 1, browY: .14, browTilt: -.8, smile: -.3, mopen: .5, teeth: 2, mw: .25, sweat: 1 } },
};

const FW = { sw: '#2f4770', swd: '#1c2d4c', swl: '#5878a8', pat: '#e6e0d0', red: '#c62a2c', knit: '#8b9088', knitD: '#585c56', knitL: '#b4b9b0', hair: '#6f4b30', hairL: '#a37c57' };
function sweaterCostume(B) {
  const c = B.c, zz = (v, amp, step, lw, col) => { for (let p = -Math.PI; p < Math.PI; p += step) B.curve([[p, v - amp], [p + step / 2, v + amp], [p + step, v - amp]], lw, col); };
  B.band(0, .5, '#3d3a36'); B.vline(0, 0, .48, .008, 'rgba(0,0,0,.4)');                                                                                 // dark trousers
  B.band(.3, 1, FW.sw); ribs(B, -3.1, 3.1, .3, .98, .06, .003, 'rgba(8,14,34,.2)');
  B.hline(.34, .012, FW.pat); zz(.42, .03, .26, .012, FW.pat); B.hline(.5, .006, FW.red);                                                                // hem pattern
  B.hline(.6, .014, FW.pat); zz(.67, .035, .26, .012, FW.pat);
  for (let p = -Math.PI + .13; p < Math.PI; p += .52) B.spot(p, .76, cc => { cc.beginPath(); cc.moveTo(0, -.032); cc.lineTo(.03, 0); cc.lineTo(0, .032); cc.lineTo(-.03, 0); cc.closePath(); cc.fillStyle = FW.pat; cc.fill(); });   // diamonds on the chest
  B.hline(.84, .006, FW.red); B.hline(.88, .012, FW.pat);
  B.band(.9, 1, FW.swl); ribs(B, -3.1, 3.1, .9, 1, .05, .004, 'rgba(8,14,34,.3)'); B.hline(.9, .01, FW.swd);                                             // light roll neck
  B.band(.3, .34, FW.swd); B.hline(.3, .006, 'rgba(8,14,34,.5)');
}
const earFlaps = (col, colL) => (Hd) => { for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; Hd.frame(c => { const x = sg * (.96 - .15 * Math.abs(Hd.fx) * (sg * Hd.fx < 0 ? 1 : 0)) + Hd.fx * .15;
  c.beginPath(); c.roundRect(x - .17, -.16, .34, .66, .14); c.fillStyle = col; c.fill(); c.lineWidth = LWH(Hd) * .8; c.strokeStyle = OUT; c.stroke();
  c.strokeStyle = colL; c.lineWidth = .03; c.globalAlpha = .6; for (let y = -.1; y < .45; y += .1) { c.beginPath(); c.moveTo(x - .12, y); c.lineTo(x + .12, y); c.stroke(); } c.globalAlpha = 1; }); } };
export const FARMER_SWEATER = {   // [HERO] small farmer at home: grey knitted cap with ear flaps and a pompom, Nordic blue sweater with cream bands, diamonds and a light roll neck, felt boots
  name: 'farmer_sweater', base: FW.sw, hairCol: FW.hair, brow: '#3e2a1a', browMin: 1, mouthY: -.54, faceY: -.04,
  G: { ...G_SMALL }, bodyW: 1.28, top: .82, flare: 1.04,
  hat: mkHat({ e0: .45, h: .5, r0: 1.04, r1: .96, dome: .6, col: FW.knit, colD: FW.knitD, colL: FW.knitL, tilt: .04, k: .2 }, knitD, { cuff: .26 }),
  hair(Hd) { Hd.side(-1, -.35, .4, .2, FW.hair); Hd.side(1, -.35, .4, .2, FW.hair); nape(Hd, FW.hair, -.3, { colL: FW.hairL }); },
  extra: earFlaps(FW.knit, FW.knitD),
  costume: sweaterCostume,
  hand: ['#2c2832'], mitten: { col: '#8b9088', cuff: '#585c56', knit: '#b4b9b0' }, boot: { col: '#6f6b67', sole: '#5b5651', lace: null },
  EX: { calm: { open: .46, browA: 0, smile: .1, mw: .11 }, smile: { open: .46, browA: 1, smile: .75, mw: .15 }, worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.6, mw: .13, sweat: 1 }, deadpan: { open: .4, smile: 0, mw: .1 } },
};

// ═══ cast, groups, variants ════════════════════════════════════════════════════════════════════════════════════════
export const CAST_CIVIL = {
  engineer_scarf: ENGINEER_SCARF, driver_woman: DRIVER_WOMAN, driver_green: DRIVER_GREEN, driver_stache: DRIVER_STACHE, cyclist: CYCLIST, granny: GRANNY, kid: KID, mayor_town: MAYOR_TOWN,
  reporter: REPORTER, cameraman: CAMERAMAN, photographer: PHOTOGRAPHER, radio_reporter: RADIO_REPORTER, shopper: SHOPPER,
  fireman_rival: FIREMAN_RIVAL, lady_flowers: LADY_FLOWERS, gent_flatcap: GENT_FLATCAP, worker_big: WORKER_BIG, worker_small: WORKER_SMALL,
  cook_camp: COOK_CAMP, worker_miner: WORKER_MINER, driver_quiet: DRIVER_QUIET, cashier: CASHIER,
  exec_leather: EXEC_LEATHER, chairman: CHAIRMAN, director_f: DIRECTOR_F, director_m: DIRECTOR_M, director_bun: DIRECTOR_BUN,
  staff_hoodie: STAFF_HOODIE, staff_cardigan: STAFF_CARDIGAN, staff_check: STAFF_CHECK, staff_blouse: STAFF_BLOUSE, staff_polo: STAFF_POLO, staff_turtle: STAFF_TURTLE,
  journalist: JOURNALIST, editor: EDITOR, printer: PRINTER, dentist: DENTIST, farmer_sweater: FARMER_SWEATER,
};
export const GROUPS = {
  town: ['engineer_scarf', 'driver_woman', 'driver_green', 'driver_stache', 'cyclist', 'granny', 'kid', 'mayor_town', 'reporter', 'cameraman', 'photographer', 'radio_reporter', 'shopper'],
  race: ['fireman_rival', 'lady_flowers', 'gent_flatcap', 'worker_big', 'worker_small'],
  peaks: ['cook_camp', 'worker_miner'],
  line: ['driver_quiet', 'cashier'],
  office: ['exec_leather', 'chairman', 'director_f', 'director_m', 'director_bun', 'staff_hoodie', 'staff_cardigan', 'staff_check', 'staff_blouse', 'staff_polo', 'staff_turtle', 'journalist', 'editor', 'printer'],
  cave: ['dentist'], winter: ['farmer_sweater'],
};
// crowd figures: office staff in six garments (hair, hair colour, glasses, garment colour, body width vary) and passers-by in coats (cap or hat, scarf)
const STAFF_GARMENTS = [
  { g: 'hoodie', cols: ['#3d4452', '#6a4a5c', '#2f5a6e', '#7a4a3a'], strings: '#ddd', pants: { col: JEANS, jeans: 1 }, shoe: SNEAK },
  { g: 'cardigan', cols: ['#d9a23a', '#b8604a', '#6a8a6a', '#8a7aa8'], inner: '#f4f1ea', pants: { col: JEANS, jeans: 1 }, shoe: SNEAK },
  { g: 'shirt', cols: ['#b8423a', '#3f6aa8', '#e8e2d4', '#5a8a6a'], check: '#33333a', pants: { col: '#4a5a72', jeans: 1 }, shoe: SNEAK },
  { g: 'blouse', cols: ['#9fc0de', '#e9c4c4', '#d4d9a8', '#f2efe6'], skirt: { col: '#2b3550' }, shoe: SHOE_BLK },
  { g: 'polo', cols: ['#58a64a', '#c4523a', '#3f6aa8', '#7a7a86'], pants: { col: '#b9a888' }, shoe: SNEAK },
  { g: 'turtle', cols: ['#2f7d7a', '#a8423a', '#3a3a52', '#c9a24a'], pants: { col: '#2a2a30' }, shoe: SNEAK },
];
const STYLES = ['short', 'parted', 'curly', 'pixie', 'longhair', 'buzz', 'bob', 'bun'], STAFF_HAIR = [['#7a5233', '#a77a52', '#462d1a'], ['#2a2420', '#56493f', '#0f0c0a'], ['#a4512b', '#d58556', '#6a2f15'], ['#e0c27a', '#f6e2a8', '#a8873e'], ['#231d1a', '#4f433c', '#0c0908'], ['#8a8d96', '#c0c3ca', '#575a63']];
function staff(i = 0) {
  const h = n => hash(i * 17.3 + n), G = STAFF_GARMENTS[Math.floor(h(1) * STAFF_GARMENTS.length)], style = STYLES[Math.floor(h(2) * STYLES.length)], hair = STAFF_HAIR[Math.floor(h(3) * STAFF_HAIR.length)];
  const fem = style === 'longhair' || style === 'bob' || style === 'bun' || style === 'pixie' || G.g === 'blouse';
  return officePerson({ name: 'staff_' + i, style, hair, g: G.g, col: G.cols[Math.floor(h(4) * G.cols.length)], inner: G.inner, strings: G.strings, check: G.check, pants: G.pants, skirt: G.skirt || (fem && h(5) > .6 ? { col: '#2b3550' } : undefined),
    shoe: G.shoe, gl: h(6) > .72 ? (h(7) > .5 ? 'round' : 'rect') : undefined, lanyard: h(8) > .4 ? 1 : 0, cheeks: h(9) > .75, bodyW: (fem ? 1.18 : 1.24) * (.93 + .16 * h(10)),
    G: fem ? { ...G_SLIM } : { ...G_MID, TL: .6, th: .35 + (h(11) - .5) * .04, sh: .35 + (h(11) - .5) * .04 }, flare: fem ? 1.18 : 1.02 });
}
export const RANKS = { staff };
export function vary(key, i = 0) {
  const k = key + ':' + i; if (VCACHE.has(k)) return VCACHE.get(k);
  const d = (key === 'staff' || key.startsWith('staff_')) && i ? staff(i + (key === 'staff' ? 0 : 7)) : key === 'staff' ? staff(0) : CAST_CIVIL[key];
  VCACHE.set(k, d); return d;
}
const VCACHE = new Map();
export default CAST_CIVIL;
