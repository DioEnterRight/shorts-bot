// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes_military.js: military and naval characters for the character rig (cast/figure.js), collected in CAST_MILITARY (also the default export).
// Same look and construction as cast/costumes.js: white head with a thick outline and frontal face, headwear on top, bell / egg / barrel body with the uniform painted on a cylinder,
// thin dark limbs, drawn gloves / mittens and boots. Every def is a copy of the closest pack def (named in brackets) with a new costume, headwear, hair and face.
// Exports: the defs below, CAST_MILITARY = { key: DEF … }, GROUPS (keys by setting: tank war, sea war, winter war, fortress, old army), RANKS (rank-and-file factories),
//   vary(key, i) (colour / face variant i of a rank-and-file def, cached), exOf (re-export). Usage as for the pack cast: R6.make(ctx, CAST_MILITARY.tanker).
//
// Tank war (1940s)
//   tanker        = tank mechanic [OLD]: black padded tanker helmet with five rolls, leather goggle strap, two goggles on the forehead and ear flaps with an earphone; brown walrus moustache,
//                   oil smear on the cheek; white undershirt, blue denim bib overalls with brass buttons, leather belt with a red-star buckle, a spanner in the belt, red polka-dot kerchief; short and stout.
//   officer       = tall thin officer, the rival [GUARD]: slicked blond hair with a side parting, gold monocle on a chain; long steel-blue double-breasted coat, two rows of brass buttons,
//                   three pens in the breast pocket, white shirt, black tie; white gloves, black shoes; smug by default.
//   officer_war   = the same man in war uniform [GUARD]: black side cap with a radio headset, black short double-breasted tank jacket with pewter buttons, dark belt with a plain frame buckle,
//                   grey riding breeches, grey gloves, tall black boots, monocle.
//   tank_crew     = tank crewman, rank-and-file [STOKER]: black side cap, black tank jacket, grey breeches, black gloves and boots; no insignia (vary() changes hair and face).
//   mechanic_old  = old mechanic [OLD]: olive flat cap, grey hair, full grey beard and moustache, rosy cheeks, quilted olive padded jacket with a patch, grey-brown trousers; short.
// Sea war (1940s)
//   craftsman     = quiet English master craftsman [ENGINEER]: herringbone tweed flat cap, round wire glasses, curved pipe in the mouth corner (the one strong trait), mustard knitted vest
//                   with a rust zigzag, white shirt, green tie, corduroy trousers, brown shoes.
//   airman        = the same man in blue-grey air-force battledress [ENGINEER]: side cap, two pleated breast pockets, waistband with a brass buckle, light blue shirt, black tie; glasses and pipe.
//   airman_fly    = the same man dressed to fly [AVIATOR]: leather flying helmet with goggles up and ear flaps, sheepskin jacket with a cream fleece collar, yellow life vest, white silk scarf.
//   officer_navy  = the rival in naval uniform [CAPTAIN]: white-top peaked cap with a black band and visor (no badge), navy double-breasted coat with 2 × 4 gold buttons, monocle, white gloves.
//   admiral_uk    = admiral, navy blue [CAPTAIN]: white peaked cap with a gold-trimmed visor and an anchor badge, big white moustache, navy coat, gold buttons, gold shoulder boards and sleeve rings.
//   admiral_de    = admiral, grey [CAPTAIN]: dark peaked cap with a silver band and a plain silver cockade, round glasses, dark hair, grey coat with silver buttons and rings, dark gloves.
// Winter war (1939–40)
//   sniper_white  = farmer-sniper in winter whites [HERO]: white snow hood round the face, white snowsuit with a drawstring and a rifle sling, white mittens, grey felt boots; small and calm.
//   officer_fi    = Finnish officer [GUARD]: grey fur cap with a blue-white cockade, blond hair and handlebar moustache, grey tunic with a stand collar and green tabs, five buttons,
//                   breast pockets, brown belt and cross strap.
//   soldier_fi    = Finnish soldier, rank-and-file [STOKER]: grey fur cap with a cockade, grey greatcoat with two rows of buttons, brown belt.
//   soldier_su    = Red Army soldier, rank-and-file [STOKER]: pointed cloth helmet with a red star, khaki greatcoat closed with hooks, crimson collar tabs, canvas belt, bag on a strap.
//   soldier_su_winter = the same in an ushanka [STOKER]: grey fur hat with frost, frosted full moustache, khaki greatcoat.
//   officer_su    = Red Army officer [CAPTAIN]: olive peaked cap with a red band and a star, brown-olive greatcoat, brass buttons, leather belt and cross strap, binoculars on the chest; stern.
//   hunter_su     = Red Army sniper [STOKER]: tan fur hat with the flaps down and a red star, brown coat, white snow cape over the shoulders; smirk.
// Fortress (early 1800s)
//   guard_young   = fortress guard at nineteen [GUARD]: tall black shako with a red plume and a gold crown plate, messy brown hair; crimson quilted tunic, two rows of gold buttons,
//                   white cross belts, white belt, navy collar, navy trousers; white gloves.
//   guard_30 / guard_45 / guard_old = the same man older: handlebar moustache · short greying beard, eye bags, faded tunic · bald, long white beard, dented worn shako with a broken plume,
//                   patched faded tunic.
//   guard_veteran = old guard [OLD]: bald, white beard to the belt, worn shako without a plume, one cross belt, satchel, patched faded tunic; bent.
//   general       = general [TYCOON]: black bicorne with a gold edge, red cockade and white plume, white curled moustache; navy coat, gold fringe epaulettes, red sash, five medals, red waist sash.
//   general_night = the general in his nightshirt [MAYOR]: white nightcap with a pompom, bald with white tufts, droopy white moustache, bushy white brows, long white nightshirt, slippers.
//   commander     = fortress commander [ENGINEER]: green peaked cap with a silver crown badge, grey hair, sideburns, monocle; green frock coat with two rows of silver buttons, white collar, brown belt.
//   recruit / soldier_stout / soldier_tache = fortress soldiers (rank-and-file fortress_soldier): ginger, glasses, nervous, tall · tan hair, rosy cheeks, short and wide · black hair, big black moustache.
//   spy           = traveller-spy [ENGINEER]: brown hood round the face, long grey-brown cloak with a brass button, leather satchel; narrow eyes.
//   cook          = fortress cook [FIREMAN]: white toque, grey hair, rosy cheeks, cream shirt, stained white apron with a bib.
// Old army (1600s)
//   farmer        = farmer [HERO]: brown felt hat with a wide brim, ginger short beard and handlebar moustache, green quilted jerkin over a cream shirt, brown belt with a brass buckle,
//                   brown breeches, yellow wooden clogs.
//   pikeman       = soldier, rank-and-file [STOKER]: wide grey felt hat, blue-grey coat with a red lining, white cross belts, brown belt, red cuffs (vary() changes hair, moustache, beard, face).
//   drummer       = drummer [STOKER]: the soldier's coat with white and red lace bars on the chest and a drum strap; cheerful.
//   army_officer  = officer [GUARD]: grey hat with a gold band and a white feather, brown moustache, one cross belt, white belt, gold gorget at the neck; shouting by default.
//   army_general  = general [TYCOON]: big curly brown wig, black hat with a gold band and a white feather, thin moustache, royal-blue coat with gold frogging, red sash, lace jabot, riding boots.
//   king          = king [TYCOON]: the general's wig and coat cut in red, gold crown with red jewels and pearls.
// Rank-and-file variants: vary('pikeman', i) / vary('tank_crew', i) … returns a def with a different hair colour, moustache or beard, cheeks, eye opening, body width and leg length,
//   so a group does not look cloned (i = 0 is the base look). RANKS[key](v) builds a def from a variant record { hair, tache, beard, cheeks, freckles, open, bw, leg }.
// Not ported (not rig characters): horses, the cow. Insignia: national ones only (red star, blue-white cockade, crown, anchor); rank shown by cut and colour (caps, epaulettes, boards, rings).
// Costume coordinates as in cast/costumes.js: phi = azimuth around the body (0 front, + = the character's left = right in the image), v = 0 hem … 1 neck (the head covers v > .86).
// Head drawing: Hd.frame (unit R, y toward the crown). Face extras (moustache, glasses, monocle) are drawn in face(c, E) in face units; the pipe and the monocle chain in extra(Hd, S),
//   mapped to the face with faceP so they slide with it and reach past the head outline.
import { egg, exOf } from './costumes.js';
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

// ═══ headwear decos (c, A, F = hat frame, h = hat, o = options) ════════════════════════════════════════════════════
// peaked cap (the pack CAPTAIN cap): shade, cord, visor, badge
function peakD(c, A, F, h, o) {
  const { R } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.1, o.shadeA ?? .25); c.fill();
  F.arc(F.e1 - .04, .98); c.lineWidth = R * .02; c.strokeStyle = 'rgba(0,0,0,.18)'; c.stroke(); c.restore();
  if (o.cord) { F.arc(oo.e0 + oo.bandH * .55, 1.02); c.lineWidth = R * .05; c.strokeStyle = o.cord; c.stroke(); }
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; visor(c, F, o.visor || '#15151b', o.bw ?? .66, o.dd ?? .17, o.trim); c.restore();
  if (o.badge) badgeAt(c, F, oo.e0 + (o.by ?? .22), 0, o.badge);
}
// anchor in a laurel oval (as the pack CAPTAIN) · red star in a brass oval · plain cockade
const anchorBadge = (c, R) => { const s = R * .2; c.beginPath(); c.ellipse(0, 0, s, s * 1.08, 0, 0, TAU); c.fillStyle = GOLD; c.fill(); c.lineWidth = R * .05; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.ellipse(0, 0, s * .7, s * .78, 0, 0, TAU); c.fillStyle = '#1d1f2c'; c.fill();
  c.strokeStyle = GOLD; c.lineWidth = s * .14; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -s * .55); c.lineTo(0, s * .45); c.moveTo(-s * .28, -s * .32); c.lineTo(s * .28, -s * .32);
  c.moveTo(-s * .42, s * .1); c.quadraticCurveTo(-s * .35, s * .5, 0, s * .5); c.quadraticCurveTo(s * .35, s * .5, s * .42, s * .1); c.stroke(); c.beginPath(); c.arc(0, -s * .62, s * .12, 0, TAU); c.stroke(); };
const starBadge = (c, R) => { const s = R * .17; c.beginPath(); c.ellipse(0, 0, s * .95, s * 1.1, 0, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = R * .045; c.strokeStyle = OUT; c.stroke(); star(c, s * .78, -1); c.fillStyle = '#c62a2c'; c.fill(); c.lineWidth = R * .02; c.strokeStyle = '#6a1016'; c.stroke(); };
const cockade = (rim, mid, dot) => (c, R) => { disc(c, R * .14, rim, R * .045); disc(c, R * .09, mid); if (dot) disc(c, R * .035, dot); };
const redStar = k => (c, R) => { star(c, R * .19 * k, -1); c.fillStyle = '#c62a2c'; c.fill(); c.lineWidth = R * .045; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); };
// side cap: turned-up curtain with a stitched edge, crease, optional small front buttons
function sideD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .5, 1.1, .32); c.fill();
  const a = wrap(F.al), ca = Math.cos(a); if (ca > .1) { poly(c, Array.from({ length: 10 }, (_, i) => F.S(.55 + .45 * i / 9, a))); c.lineWidth = R * .03; c.strokeStyle = 'rgba(0,0,0,.4)'; c.stroke(); }
  c.restore();
  const y0 = oo.e0 - .02, y1 = oo.e0 + oo.h * .42;
  F.ring(y0, y1, 1.02, 1.0); c.fillStyle = o.fold || h.col; c.fill(); c.save(); F.ring(y0, y1, 1.02, 1.0); c.clip(); c.fillStyle = F.shade(y0 + .1, 1.15, .3); c.fill();
  c.setLineDash([R * .06, R * .045]); F.arc(y1 - .05, 1.0); c.lineWidth = R * .022; c.strokeStyle = o.stitch || 'rgba(214,220,236,.55)'; c.stroke(); c.setLineDash([]); c.restore();
  F.ring(y0, y1, 1.02, 1.0); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke();
  if (o.buttons) for (const dx of [-.09, .09]) badgeAt(c, F, y0 + .1, dx, (cc, RR) => disc(cc, RR * .05, BRASS, RR * .02));
}
// shako (the pack GUARD shako): plume 'full' | 'broken' | null, crown plate or star, gold top band, worn scuffs, dent, chin strap
function shakoD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .5, 1, .25); c.fill();
  const [hx, hy] = F.P(-F.sd * .5, oo.e0 + oo.h * .55); c.beginPath(); c.ellipse(hx, hy, R * .07, R * .42, F.ang, 0, TAU); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill();
  if (o.worn) for (let i = 0; i < 26 * o.worn; i++) { const a = wrap((hash(i * 4.1) - .5) * 3 + F.al), ca = Math.cos(a); if (ca < .15) continue; const p = F.S(.05 + .4 * hash(i * 2.3), a); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + R * .03, p[1] - R * .1); c.lineWidth = R * .025; c.strokeStyle = 'rgba(150,145,160,.45)'; c.stroke(); }
  if (o.dent) { for (const [x0, y0, x1, y1] of [[.15, e1 - .02, .3, e1 - .4], [.32, e1 - .05, .42, e1 - .3]]) { const a = F.P(x0, y0), b = F.P(x1, y1); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = R * .035; c.strokeStyle = 'rgba(255,255,255,.22)'; c.stroke(); } }
  c.restore();
  if (o.top !== false) { F.arc(e1 - .05, 1.0); c.lineWidth = R * .04; c.strokeStyle = o.gold || GOLD; c.stroke(); }
  const pc = o.plumeCol || '#d8303c';
  if (o.plume === 'full') { const [px, py] = F.P(0, e1 + .36), plume = () => furPath(c, px, py, R * .18, R * .42, F.ang, 12, .14, 9, .5);
    merged(c, [plume], pc, F.lw); c.save(); plume(); c.clip(); c.strokeStyle = 'rgba(120,10,20,.55)'; c.lineWidth = R * .03; for (const d of [-.08, .06]) { const [ax, ay] = F.P(d, e1 + .1), [bx, by] = F.P(d * 1.4, e1 + .7); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } c.restore(); }
  else if (o.plume === 'broken') { const st = () => furPath(c, ...F.P(0, e1 + .14), R * .14, R * .17, F.ang, 8, .2, 4, .5), tip = () => furPath(c, ...F.P(.34, e1 + .02), R * .1, R * .26, F.ang + 1.9, 8, .22, 6, .5);
    merged(c, [st, tip], pc, F.lw); }
  if (o.plume) { const [bx, by] = F.P(0, e1 + .02); c.beginPath(); c.ellipse(bx, by, R * .14, R * .07, F.ang, 0, TAU); c.fillStyle = o.gold || GOLD; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke(); }
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; visor(c, F, '#0f0f14', .55, .08); c.restore();
  if (o.plate === 'crown') badgeAt(c, F, oo.e0 + oo.h * .42, 0, (cc, RR) => crownBadge(cc, RR * .3, o.gold || GOLD, o.goldD || GOLDD));
  else if (o.plate === 'star') badgeAt(c, F, oo.e0 + .5, 0, (cc, RR) => { const s = RR * .26; cc.beginPath(); for (let i = 0; i < 16; i++) { const a = -HP + i / 16 * TAU, r = i % 2 ? s * .62 : s; cc.lineTo(Math.cos(a) * r, Math.sin(a) * r); } cc.closePath(); cc.fillStyle = GOLD; cc.fill(); cc.lineWidth = RR * .04; cc.strokeStyle = OUT; cc.stroke(); });
  if (o.chin) { c.save(); c.globalAlpha *= F.vis; const fx = A.Hd.fx * .2; poly(c, [[-.92, .32], [-.82, -.4], [-.45, -.86], [0, -.96], [.45, -.86], [.82, -.4], [.92, .32]].map(([x, y]) => A.Hd.P(x * (1 - .3 * Math.abs(A.Hd.fx)) + fx, y)));
    c.lineWidth = R * .09; c.strokeStyle = OUT; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); c.lineWidth = R * .05; c.strokeStyle = GOLD; c.stroke(); c.restore(); }
}
// fur hat (fur cap / ushanka with the flaps tied up): fur strokes, fuzzy outline, turned-up fur band, front badge, frost
function furD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, P = o.pal, lw = F.lw, top = e1 + oo.r1 * (oo.dome || 0), y0 = oo.e0 - .03, y1 = oo.e0 + (o.bandH ?? .27);
  const blob = (ya, yb, sx, n, amp, seed) => { const [cx, cy] = F.C((ya + yb) / 2); return () => furPath(c, cx, cy, F.rAt((ya + yb) / 2) * sx * R, (yb - ya) * .5 * R, F.ang, n, amp, seed, .5); };
  const tex = (ya, yb, sx, n, seed) => { for (let i = 0; i < n; i++) { const x = (hash(i * 3.1 + seed) - .5) * 2 * F.rAt(yb) * sx * .95, y = lerp(ya, yb, hash(i * 7.7 + seed)), p = F.P(x, y), q = F.P(x + (hash(i * 5.3) - .5) * .08, y + .1);
    c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineWidth = R * .03; c.strokeStyle = i % 3 ? P.dark : P.light; c.globalAlpha = .55; c.stroke(); c.globalAlpha = 1; }
    if (o.frost) for (let i = 0; i < n * .3; i++) { const p = F.P((hash(i * 9.1 + seed) - .5) * 1.6 * F.rAt(yb) * sx, lerp(ya, yb, .4 + .6 * hash(i * 1.7 + seed))); c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(p[0] + R * .05, p[1] - R * .03); c.lineWidth = R * .035; c.strokeStyle = 'rgba(255,255,255,.9)'; c.stroke(); } };
  const dome = blob(oo.e0 + .05, top, 1.06, 22, .05, 5), band = blob(y0, y1, 1.14, 22, .07, 9);
  for (const [sh, ya, yb, sx] of [[dome, oo.e0 + .05, top, 1.06], [band, y0, y1, 1.14]]) {
    sh(); c.lineWidth = lw; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); sh(); c.fillStyle = P.col; c.fill();
    c.save(); sh(); c.clip(); tex(ya, yb, sx, sh === dome ? 110 : 70, sh === dome ? 1 : 2); c.fillStyle = F.shade((ya + yb) / 2, 1.2, .34); c.fillRect(-1e4, -1e4, 2e4, 2e4);
    if (sh === band) for (const dx of [-.32, .32]) { const a = hatFront(F, y1 - .03, dx), b = hatFront(F, y0 + .06, dx * .93); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = R * .025; c.strokeStyle = 'rgba(0,0,0,.3)'; c.stroke(); }
    c.restore(); }
  if (o.badge) badgeAt(c, F, (y0 + y1) / 2 + .03, 0, o.badge);
}
// ear flaps hanging from a hat rim (pack AVIATOR ear flaps): leather or fur, optional earphone disc; S.flaps [L, R] swings them
const flaps = ({ col, trim, y0 = .44, w = .32, h = .62, phone, fur }) => (Hd, S) => {
  const Fl = (S && S.flaps) || [0, 0], fx = Hd.fx;
  for (const sg of [-1, 1]) {
    if (sg * fx > .45 && Hd.back < .5) continue;
    const a = (sg > 0 ? Fl[0] : Fl[1]) * sg, x0 = sg * (.9 - .25 * Math.abs(fx) * (sg * fx < 0 ? 1 : 0)) + fx * .15;
    Hd.frame(cc => { cc.save(); cc.translate(x0, y0); cc.rotate(a);
      const path = () => { cc.beginPath(); cc.moveTo(-w / 2, 0); cc.lineTo(-w / 2, -h + w / 2); cc.quadraticCurveTo(-w / 2, -h, 0, -h); cc.quadraticCurveTo(w / 2, -h, w / 2, -h + w / 2); cc.lineTo(w / 2, 0); cc.closePath(); };
      if (fur) { const P = [() => furPath(cc, 0, -h * .45, w * .55, h * .55, 0, 10, .14, 7 + sg)]; merged(cc, P, col, .1); cc.save(); P[0](); cc.clip(); cc.strokeStyle = fur.dark; cc.lineWidth = .03; cc.globalAlpha = .5; for (let i = 0; i < 12; i++) { const x = (hash(i * 3 + sg) - .5) * w * .9, y = -h * hash(i * 7 + sg); cc.beginPath(); cc.moveTo(x, y); cc.lineTo(x + .02, y - .08); cc.stroke(); } cc.restore(); }
      else { path(); cc.lineWidth = .1; cc.strokeStyle = OUT; cc.lineJoin = 'round'; cc.stroke(); cc.fillStyle = col; cc.fill();
        if (trim) { cc.beginPath(); cc.moveTo(-sg * w * .5, -.02); cc.lineTo(-sg * w * .5, -h + w * .55); cc.quadraticCurveTo(-sg * w * .5, -h + .03, -sg * w * .1, -h + .04); cc.lineWidth = .06; cc.strokeStyle = trim; cc.stroke(); }
        cc.beginPath(); cc.ellipse(sg * .04, -h * .45, .035, h * .3, 0, 0, TAU); cc.fillStyle = 'rgba(255,220,170,.18)'; cc.fill(); }
      if (phone) { cc.beginPath(); cc.ellipse(0, -h * .42, w * .42, h * .24, 0, 0, TAU); cc.fillStyle = phone; cc.fill(); cc.lineWidth = .05; cc.strokeStyle = OUT; cc.stroke(); cc.beginPath(); cc.ellipse(0, -h * .42, w * .22, h * .13, 0, 0, TAU); cc.lineWidth = .025; cc.strokeStyle = 'rgba(255,255,255,.25)'; cc.stroke(); }
      cc.restore(); });
  }
};
// flat cap: panel seams, tweed flecks or herringbone, top button, short visor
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
function flyD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, lw = A.Hd.wOut;
  c.save(); c.lineCap = 'round'; for (const s0 of [0, .9, -.9]) { const a = wrap(F.al + s0), ca = Math.cos(a); if (ca < .1) continue; poly(c, Array.from({ length: 12 }, (_, i) => F.S(.06 + .88 * i / 11, a))); c.lineWidth = R * .035 * (.4 + .6 * ca); c.strokeStyle = 'rgba(40,20,8,.55)'; c.stroke(); }
  F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.1, .3); c.fill(); c.restore();
  const s0 = oo.e0 + .2, s1 = oo.e0 + .3; F.ring(s0, s1, 1.04); c.fillStyle = '#3a2416'; c.fill(); F.ring(s0, s1, 1.04); c.lineWidth = lw * .7; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; const kx = F.kx, yy = (s0 + s1) / 2 + .02 - F.kk * .9;
  for (const sg of [-1, 1]) { const [gx, gy] = F.P(sg * .36 * kx + .5 * F.fx, yy), rr = R * .21;
    c.beginPath(); c.ellipse(gx, gy, rr * kx, rr, F.ang, 0, TAU); c.fillStyle = o.rim; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.ellipse(gx, gy, rr * .66 * kx, rr * .66, F.ang, 0, TAU); c.fillStyle = o.lens; c.fill(); c.lineWidth = lw * .55; c.strokeStyle = 'rgba(0,0,0,.5)'; c.stroke();
    c.beginPath(); c.ellipse(gx - rr * .22 * kx, gy + rr * .22, rr * .2 * kx, rr * .13, F.ang - .5, 0, TAU); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); }
  const [b0x, b0y] = F.P(-.1 * kx + .5 * F.fx, yy), [b1x, b1y] = F.P(.1 * kx + .5 * F.fx, yy); c.beginPath(); c.moveTo(b0x, b0y); c.lineTo(b1x, b1y); c.lineWidth = R * .07; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .04; c.strokeStyle = o.rim; c.stroke(); c.restore();
}
// padded tanker helmet: five rolls over the dome (ten round the crown), leather goggle strap, two goggles on the forehead, brass plate
function tankD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); c.lineCap = 'round';
  const rolls = []; for (let j = 0; j < 10; j++) { const a = wrap(j / 10 * TAU + F.al + .31), ca = Math.cos(a); if (ca > -.1) rolls.push([a, ca]); } rolls.sort((p, q) => p[1] - q[1]);
  for (const [a, ca] of rolls) { const pts = Array.from({ length: 16 }, (_, i) => F.S(.03 + .86 * i / 15, a)), k = .4 + .6 * Math.max(0, ca);
    poly(c, pts); c.lineWidth = R * .26 * k; c.strokeStyle = OUT; c.stroke(); poly(c, pts); c.lineWidth = R * .19 * k; c.strokeStyle = h.col; c.stroke(); poly(c, pts.slice(1, 12)); c.lineWidth = R * .05 * k; c.strokeStyle = h.colL; c.globalAlpha = .7; c.stroke(); c.globalAlpha = 1; }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.2, .38); c.fill(); c.restore();
  const s0 = oo.e0 + .04, s1 = oo.e0 + .24; F.ring(s0, s1, 1.05); c.fillStyle = o.strap; c.fill(); c.save(); F.ring(s0, s1, 1.05); c.clip(); c.fillStyle = F.shade(s0, 1.2, .38); c.fill();
  c.setLineDash([R * .06, R * .045]); F.arc((s0 + s1) / 2, 1.05); c.lineWidth = R * .022; c.strokeStyle = 'rgba(243,205,128,.7)'; c.stroke(); c.setLineDash([]); c.restore();
  F.ring(s0, s1, 1.05); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; const gx = .3 * F.fx, gy = s1 + .06, gys = gy - F.kk * F.rAt(gy) * .9, K = F.kx, rr = .25;
  { const a = F.P(gx - .08 * K, gys), b = F.P(gx + .08 * K, gys); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = R * .09; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .05; c.strokeStyle = '#5a5d68'; c.stroke(); }
  for (const sg of [-1, 1]) { const [x, y] = F.P(gx + sg * .3 * K, gys);
    c.beginPath(); c.ellipse(x, y, rr * R * K, rr * R, F.ang, 0, TAU); c.fillStyle = '#4c4f5a'; c.fill(); c.lineWidth = A.Hd.wOut * .95; c.strokeStyle = OUT; c.stroke();
    const g = c.createLinearGradient(x - R * .1, y + R * .12, x + R * .1, y - R * .12); g.addColorStop(0, '#47707f'); g.addColorStop(1, '#dff2f8');
    c.beginPath(); c.ellipse(x, y, rr * .66 * R * K, rr * .66 * R, F.ang, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = R * .03; c.strokeStyle = '#22242a'; c.stroke();
    c.beginPath(); c.ellipse(x - rr * .2 * R * K, y + rr * .25 * R, rr * .22 * R * K, rr * .09 * R, F.ang + .75, 0, TAU); c.fillStyle = 'rgba(255,255,255,.9)'; c.fill(); }
  c.restore();
}
// pointed cloth helmet with a star: seams, knob on top, soft visor, turned-up flap band with buttons
function budD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o;
  c.save(); F.crown(); c.clip(); for (const s of [0, 1.2, -1.2]) { const a = wrap(F.al + s), ca = Math.cos(a); if (ca < .1) continue; poly(c, Array.from({ length: 12 }, (_, i) => F.S(.3 + .68 * i / 11, a))); c.lineWidth = R * .03; c.strokeStyle = 'rgba(40,32,12,.35)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .6, 1.1, .3); c.fill(); c.restore();
  const [kx, ky] = F.P(0, e1 + oo.r1 * oo.dome), [tx, ty] = F.P(0, e1 + oo.r1 * oo.dome + .22); c.beginPath(); c.moveTo(kx, ky); c.lineTo(tx, ty); c.lineWidth = R * .14; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke(); c.lineWidth = R * .07; c.strokeStyle = h.col; c.stroke();
  const y0 = oo.e0 - .02, y1 = oo.e0 + .2; F.ring(y0, y1, 1.05, 1.03); c.fillStyle = h.colL; c.fill(); F.ring(y0, y1, 1.05, 1.03); c.lineWidth = A.Hd.wOut * .8; c.strokeStyle = OUT; c.stroke();
  for (const dx of [-.62, .62]) badgeAt(c, F, y0 + .1, dx, (cc, RR) => disc(cc, RR * .05, h.colD, RR * .02));
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; visor(c, F, h.colD, .5, .11); c.restore();
  badgeAt(c, F, oo.e0 + .42, 0, redStar(1.2));
}
// bicorne: crescent worn sideways (narrows when the head turns), gold edge, cockade with a gold loop, white plume behind
function bicorneD(c, A, F, h, o) {
  const { R } = F, oo = F.o, Hd = A.Hd, w = lerp(1.8, .72, Math.abs(Hd.fx)), y0 = oo.e0 - .04, ht = 1.0;
  const pl = () => furPath(c, ...F.P(.15, y0 + ht + .1), R * .2, R * .5, F.ang + .3, 12, .12, 13, .5); merged(c, [pl], o.plume || '#f8f5ee', F.lw);
  c.save(); pl(); c.clip(); c.strokeStyle = 'rgba(160,150,180,.7)'; c.lineWidth = R * .025; const pa = F.P(.1, y0 + ht - .2), pb = F.P(.3, y0 + ht + .55); c.beginPath(); c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.stroke(); c.restore();
  const top = Array.from({ length: 25 }, (_, i) => { const x = -w + 2 * w * i / 24, q = x / w; return F.P(x, y0 + .1 + ht * Math.pow(Math.max(0, 1 - q * q), .6)); }), bot = Array.from({ length: 25 }, (_, i) => { const x = w - 2 * w * i / 24, q = x / w; return F.P(x, y0 - .03 + .2 * q * q); });
  const cres = () => { poly(c, top.concat(bot)); c.closePath(); };
  cres(); c.fillStyle = h.col; c.fill(); c.save(); cres(); c.clip(); c.fillStyle = F.shade(y0 + .4, w * .8, .35); c.fillRect(-1e4, -1e4, 2e4, 2e4);
  poly(c, top); c.lineWidth = R * .2; c.strokeStyle = OUT; c.stroke(); poly(c, top); c.lineWidth = R * .13; c.strokeStyle = GOLD; c.stroke(); poly(c, top); c.lineWidth = R * .05; c.strokeStyle = '#f4d98a'; c.stroke(); c.restore();
  cres(); c.lineWidth = F.lw; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  if (F.vis < .02) return; c.save(); c.globalAlpha *= F.vis; const cx = .45 * Hd.fx, a = F.P(cx, y0 + .12), b = F.P(cx, y0 + .78);
  c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = R * .13; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .07; c.strokeStyle = GOLD; c.stroke();
  c.translate(b[0], b[1]); disc(c, R * .17, '#bd2443', R * .05); disc(c, R * .07, '#f3efe4'); c.restore();
}
// nightcap: turned-up rim, folds, floppy tail with a pompom
function nightD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, s = F.fx > .3 ? 1 : -1;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(oo.e0 + oo.h * .5, 1.1, .22); c.fill(); c.restore();
  const a = F.P(s * -.45, e1 + .15), b = F.P(s * .35, e1 + .45), tip = F.P(s * 1.32, oo.e0 - .1), m1 = F.P(s * 1.2, e1 + .3), m2 = F.P(s * .4, e1 + .82);
  const tail = () => { c.beginPath(); c.moveTo(a[0], a[1]); c.quadraticCurveTo(m1[0], m1[1], tip[0], tip[1]); c.quadraticCurveTo(m2[0], m2[1], b[0], b[1]); c.closePath(); };
  tail(); c.lineWidth = F.lw; c.strokeStyle = OUT; c.stroke(); tail(); c.fillStyle = h.col; c.fill(); c.save(); tail(); c.clip(); c.fillStyle = F.shade(e1, 1.2, .2); c.fillRect(-1e4, -1e4, 2e4, 2e4); c.restore();
  const pom = () => furPath(c, tip[0], tip[1], R * .16, R * .16, 0, 10, .2, 5, .5); merged(c, [pom], h.col, F.lw);
  const y0 = oo.e0 - .03, y1 = oo.e0 + .14; F.ring(y0, y1, 1.06, 1.05); c.fillStyle = h.col; c.fill(); c.save(); F.ring(y0, y1, 1.06, 1.05); c.clip(); F.ribs(y0, y1, 1.06, 1.05, 30, .02, 'rgba(120,115,140,.4)'); c.restore();
  F.ring(y0, y1, 1.06, 1.05); c.lineWidth = A.Hd.wOut * .8; c.strokeStyle = OUT; c.stroke();
}
// chef's toque: pleated band, three puffs on top
function toqueD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, P = [[-.5, e1 + .2, .42], [.48, e1 + .22, .42], [0, e1 + .42, .48]].map(([x, y, r], i) => { const [px, py] = F.P(x * F.kx, y); return () => furPath(c, px, py, R * r, R * r * .85, F.ang, 9, .08, 3 + i, .4); });
  merged(c, P, h.col, F.lw); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); c.fillStyle = F.shade(e1 + .3, 1.3, .2); c.fillRect(-1e4, -1e4, 2e4, 2e4); c.restore();
  c.save(); F.crown(); c.clip(); F.ribs(oo.e0, e1, 1, 1, 22, .02, 'rgba(120,112,130,.35)'); c.restore();
  const y0 = oo.e0 - .02, y1 = oo.e0 + .18; F.ring(y0, y1, 1.04, 1.03); c.fillStyle = h.col; c.fill(); F.ring(y0, y1, 1.04, 1.03); c.lineWidth = A.Hd.wOut * .8; c.strokeStyle = OUT; c.stroke();
}
// royal crown: red velvet cap, eight points with pearls (back ones darker), jewels on the band
function crownD(c, A, F, h, o) {
  const { R, e1 } = F, oo = F.o, pts = [];
  for (let j = 0; j < 8; j++) { const a = wrap(j / 8 * TAU + F.al + TAU / 16), ca = Math.cos(a); if (ca > .05) pts.push([a, ca]); } pts.sort((p, q) => p[1] - q[1]);
  for (const [a, ca] of pts) { const r = oo.r1, bx = r * Math.sin(a), by = e1 - F.kk * r * ca, wd = .26 * (.4 + .6 * ca), b0 = F.P(bx - wd, by + .02), b1 = F.P(bx + wd, by + .02), tp = F.P(bx, by + .48);
    c.beginPath(); c.moveTo(b0[0], b0[1]); c.lineTo(tp[0], tp[1]); c.lineTo(b1[0], b1[1]); c.closePath(); c.fillStyle = h.col; c.fill(); c.lineWidth = F.lw * .6; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.arc(tp[0], tp[1], R * .075, 0, TAU); c.fillStyle = '#f6f3ea'; c.fill(); c.lineWidth = F.lw * .45; c.stroke(); }
  c.save(); F.crown(); c.clip(); c.fillStyle = F.shade(oo.e0 + oo.h * .5, 1.1, .3); c.fill(); F.arc(oo.e0 + .08, 1.0); c.lineWidth = R * .03; c.strokeStyle = h.colD; c.stroke(); c.restore();
  if (F.vis < .02) return; for (const dx of [-.45, 0, .45]) badgeAt(c, F, oo.e0 + .2, dx, (cc, RR) => { cc.beginPath(); cc.ellipse(0, 0, RR * .08, RR * .1, 0, 0, TAU); cc.fillStyle = dx ? '#c8352b' : '#2f5fa8'; cc.fill(); cc.lineWidth = RR * .025; cc.strokeStyle = OUT; cc.stroke(); });
}

// hood round the face (drawn behind the head in hairBack and as a rim over the head edge in hairTop): outer shape with a small point, face opening that slides with the face
const hoodOut = c => { c.beginPath(); c.moveTo(-.95, -.9); c.bezierCurveTo(-1.42, -.4, -1.45, .55, -1.0, 1.05); c.quadraticCurveTo(-.5, 1.42, 0, 1.52); c.quadraticCurveTo(.5, 1.42, 1.0, 1.05); c.bezierCurveTo(1.45, .55, 1.42, -.4, .95, -.9); c.quadraticCurveTo(0, -1.25, -.95, -.9); c.closePath(); };
const hood = ({ col, fold, strings, rimShade = 'rgba(40,30,20,.32)' }) => ({
  hairBack(Hd) { if (Hd.back > .5) return; Hd.frame(c => { hoodOut(c); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); c.fillStyle = col; c.fill(); }); },
  hairTop(Hd) { Hd.frame(c => { const fx = Hd.fx * .2, kx = 1 - .1 * Math.abs(Hd.fx), back = Hd.back > .5;
    const P = () => { hoodOut(c); if (!back) { c.moveTo(fx + .84 * kx, -.04); c.ellipse(fx, -.04, .84 * kx, .9, 0, 0, TAU, true); c.closePath(); } };
    P(); c.fillStyle = col; c.fill('evenodd'); c.save(); P(); c.clip('evenodd'); const [lx, ly] = lightH(Hd), g = c.createLinearGradient(lx, ly, -lx, -ly); g.addColorStop(.3, 'rgba(255,250,240,.08)'); g.addColorStop(1, 'rgba(30,22,50,.32)'); c.fillStyle = g; c.fillRect(-2, -2, 4, 4);
      c.strokeStyle = fold; c.lineWidth = .035; c.lineCap = 'round'; for (const [x0, y0, x1, y1] of back ? [[-.5, 1.2, -.6, -.6], [.1, 1.4, .05, -.8], [.6, 1.1, .7, -.5]] : [[-1.1, .5, -1.0, -.4], [1.12, .5, 1.02, -.4], [-.15, 1.45, -.2, 1.05]]) { c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2 + .1, (y0 + y1) / 2, x1, y1); c.stroke(); }
      if (!back) { c.beginPath(); c.ellipse(fx, -.04, .9 * kx, .96, 0, 0, TAU); c.lineWidth = .14; c.strokeStyle = rimShade; c.stroke(); } c.restore();
    hoodOut(c); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); if (!back) { c.beginPath(); c.ellipse(fx, -.04, .84 * kx, .9, 0, 0, TAU); c.lineWidth = LWH(Hd) * .9; c.stroke(); }
    if (strings && !back) { c.lineCap = 'round'; c.beginPath(); c.moveTo(fx - .14, -.92); c.quadraticCurveTo(fx - .2, -1.1, fx - .16, -1.3); c.moveTo(fx + .14, -.92); c.quadraticCurveTo(fx + .2, -1.1, fx + .18, -1.32); c.lineWidth = .05; c.strokeStyle = OUT; c.stroke(); } }); },
});
// big curly wig behind the head (old army general and king); from behind the rig fills the head with hairCol
const WIG = '#3d2a1f', WIGL = '#75563f';
function wigBack(Hd) { Hd.frame(c => { const fx = Hd.fx * .15, P = [() => furPath(c, -1.0 + fx, -.55, .48, 1.0, .08, 13, .18, 3), () => furPath(c, 1.0 + fx, -.55, .48, 1.0, -.08, 13, .18, 5), () => furPath(c, fx, .25, 1.22, 1.0, 0, 16, .12, 7)];
  merged(c, P, WIG, LWH(Hd)); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); c.strokeStyle = WIGL; c.lineWidth = .045; c.lineCap = 'round';
  for (let i = 0; i < 40; i++) { const x = (hash(i * 3.7) - .5) * 2.8 + fx, y = -1.4 + hash(i * 5.9) * 2.5, r = .08 + .04 * hash(i); c.beginPath(); c.arc(x, y, r, hash(i * 2) * 6, hash(i * 2) * 6 + 3.6); c.stroke(); } c.restore(); }); }
function wigFront(Hd) { for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; Hd.frame(c => { const x = sg * .98 + Hd.fx * .2, P = [() => furPath(c, x, -.15, .26, .62, 0, 10, .2, 11 + sg)]; merged(c, P, WIG, LWH(Hd)); c.save(); P[0](); c.clip(); c.strokeStyle = WIGL; c.lineWidth = .045;
  for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(x + (hash(i + sg) - .5) * .3, -.7 + i * .14, .07, 1, 4.6); c.stroke(); } c.restore(); }); } }

// ═══ palettes ═════════════════════════════════════════════════════════════════════════════════════════════════════
const HELM = '#2b2c32', HELMD = '#121316', HELML = '#585b66', LEATH = '#8a5a30', LEATHD = '#4f3018', MOU = '#7a4a26', MOUD = '#46260e', DEN = '#2f4688', DEND = '#17244e', DENL = '#4a66b4', SCAR = '#c22a2a', SCARD = '#841616';
const COAT = '#8ea2b8', COATL = '#b9c8d8', COATD = '#566b82', BLOND = '#e8c765', BLONDL = '#fbeaa8', BLONDD = '#b28a32';
const JK = '#30313a', JKL = '#5c5f6b', JKD = '#16171b', BRE = '#7c828e', BRED = '#4b505b', PEW = '#a5acb8', PEWD = '#5b616d', SHIRTG = '#b9bec6';
const QLT = '#8d8b5c', QLTL = '#b3b17e', QLTD = '#56553a', CAPO = '#6d7460', CAPOL = '#979e86', CAPOD = '#40463a', GREYH = '#c6c8d0', GREYHD = '#868a96', TROU = '#57524c';
const TWD = '#8b6a47', TWDL = '#b8966a', TWDD = '#563f27', VMU = '#d9a23c', VRU = '#b4512a', VCR = '#f4e3b9', SHRT = '#fbfaf6', TIEG = '#2e5a3b', CORD = '#7b5535', HAIRB = '#4e3627', HAIRBL = '#76563d';
const ABL = '#6f7f95', ABLD = '#56657a', ABLL = '#8b9bb0', ABLDD = '#3c4758', RSH = '#c4d6ea', TIEK = '#17161b', LTH = '#70452a', LTHL = '#a87244', LTHD = '#3d2516', FUR = '#f2e6c8', MAE = '#eabb2e', MAED = '#ad8018';
const NAVY = '#252d47', NAVYL = '#3f4b70', NAVYD = '#121622', CAPW = '#f8f7f2', CAPWD = '#c4c7d0', CAPB = '#18181e';
const FINN = '#7f8a94', FINND = '#566069', FINNL = '#aab4bd', KHAKI = '#8c7a4c', KHAKID = '#5f5232', KHAKIL = '#b5a472', CLOTH = '#857748', CLOTHD = '#5c5130', CLOTHL = '#9c8f62', SOVOFF = '#6c5545', SOVOFFD = '#46362b', BROWNC = '#7a6244', BROWND = '#4f3e2a', LEA = '#6b4a30', CANVAS = '#b9ab84';
const FURG = { col: '#7c848f', dark: '#4a515b', light: '#aeb6c1' }, FURS = { col: '#8a8f97', dark: '#575c65', light: '#bcc1c9' }, FURT = { col: '#ab9068', dark: '#6e583a', light: '#d6c09a' };
const SNOW = '#efebe0', SNOWD = '#cfc8b6';
const TUN = '#b3244c', FNAVY = '#232b4e', FLEG = '#2e3868', WBELT = '#f3efe4', SHK = '#232227';
const HFELT = '#573d2c', HFELTD = '#34241a', HFELTL = '#80593d', GING = '#cc6a2a', GINGD = '#8f4216', GINGL = '#f2a65e', JERK = '#67843f', JERKD = '#47602c', JERKL = '#93b062', OSHIRT = '#f1e7cf';
const SCOAT = '#5f7896', SCOATD = '#465c76', SHAT = '#7b8594', SHATD = '#565f6d', SHATL = '#a3adba', SRED = '#c8352b', SBELT = '#f2eee3';
// hair palettes for variants
const HAIRS = [{ col: '#4a2e1e', l: '#6e4a30' }, { col: '#1e1b1f', l: '#4a4652' }, { col: '#c4622a', l: '#eba05e' }, { col: '#d6b266', l: '#f3dea2' }, { col: '#6f4b30', l: '#a37c57' }, { col: '#8a8d96', l: '#c0c3ca' }, { col: '#93704a', l: '#c09a6e' }];

// ═══ body proportions (copied from the pack defs) ═══
const G_SLIM = { TL: .58, BW: .19, th: .36, sh: .36, ua: .31, fa: .3, shW: .13, shDrop: .14, hipW: .075, foot: .085, handL: .13, handW: .088, cuffL: .055 };
const G_TALL = { TL: .62, BW: .17, th: .39, sh: .39, ua: .32, fa: .31, shW: .12, shDrop: .13, hipW: .07, foot: .088, handL: .13, handW: .086, cuffL: .05 };
const G_MID = { TL: .58, BW: .2, th: .35, sh: .35, ua: .3, fa: .29, shW: .14, shDrop: .15, hipW: .08, foot: .09, handL: .13, handW: .09, cuffL: .05 };
const G_STOUT = { R: .26, TL: .64, BW: .2, th: .29, sh: .29, ua: .3, fa: .29, shW: .18, shDrop: .19, hipW: .1, foot: .088, ankle: .065, handL: .135, handW: .1, cuffL: .07, bootK: 1.1 };
const G_BARREL = { TL: .62, BW: .21, th: .3, sh: .3, ua: .3, fa: .29, shW: .17, shDrop: .17, hipW: .09, foot: .088, handL: .135, handW: .1, cuffL: .07, bootK: 1.08 };
const G_SHORTWIDE = { TL: .54, BW: .21, th: .29, sh: .29, ua: .28, fa: .27, shW: .19, shDrop: .17, hipW: .1, foot: .085, handL: .13, handW: .095, cuffL: .05, bootK: 1.05 };
const G_SMALL = { TL: .54, BW: .19, th: .29, sh: .29, ua: .29, fa: .28, shW: .13, shDrop: .14, hipW: .075, foot: .082, handL: .125, handW: .09, cuffL: .05 };
const BOOT_BLK = { col: '#18171d', sole: '#0b0a0e', lace: null }, BOOT_TALL = { col: '#2b2c35', sole: '#0f0f13', lace: null }, SHOE_BR = { col: '#4b3527', sole: '#1e140e', lace: '#d9c09a' };
const GL_WHITE = { col: '#f6f3ec', cuff: '#dcd6ca', flare: .35 }, GL_BLACK = { col: '#2c2c33', cuff: '#1a1a20', flare: .28 };

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// TANK WAR
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const tankHat = mkHat({ e0: .42, h: .4, r0: 1.07, r1: 1.0, dome: .78, col: HELM, colD: HELMD, colL: HELML, tilt: .06, k: .17 }, tankD, { strap: LEATH });
function tankerCostume(B) {
  const c = B.c;
  B.band(0, 1, '#f3efe9'); for (let p = -1.6; p <= 1.6; p += .11) B.vline(p, .45, 1, .004, 'rgba(120,108,150,.3)');                         // ribbed undershirt
  B.band(0, .48, DEN); B.panel(-.55, .55, .46, .8, DEN, 12); B.poly([[-.55, .47], [.55, .47], [.55, .8], [-.55, .8]], null, DEND, .009);      // bib overalls
  for (const sg of [-1, 1]) { B.panel(sg * .45 - .09, sg * .45 + .09, .78, 1, DEN, 4); button(B, sg * .45, .77, .021); }
  B.panel(Math.PI - .38, Math.PI - .2, .46, 1, DEN, 3); B.panel(Math.PI + .2, Math.PI + .38, .46, 1, DEN, 3);
  B.poly([[-.18, .56], [.22, .56], [.22, .7], [-.18, .7]], DENL, DEND, .006); c.setLineDash([.01, .007]); B.curve([[-.15, .665], [.19, .665]], .0035, 'rgba(243,205,128,.8)'); c.setLineDash([]);
  B.vline(.03, 0, .3, .01, DEND); for (const sg of [-1, 1]) B.vline(sg * .62, .02, .45, .006, DENL);
  for (const [ph, v, r] of [[.55, .12, .045], [-.25, .08, .03]]) B.spot(ph, v, c => { c.beginPath(); c.ellipse(0, 0, r * 1.6, r * .7, .4, 0, TAU); c.fillStyle = 'rgba(14,16,34,.36)'; c.fill(); });   // oil stains
  belt(B, .31, .39, LEATH, null);
  B.spot(0, .35, c => { c.fillStyle = BRASS; c.fillRect(-.045, -.035, .09, .07); c.lineWidth = .007; c.strokeStyle = OUT; c.strokeRect(-.045, -.035, .09, .07); star(c, .026); c.fillStyle = '#d42a2a'; c.fill(); c.lineWidth = .004; c.stroke(); });
  B.spot(-.5, .26, c => { c.rotate(.12); c.fillStyle = '#aab1bc'; c.fillRect(-.012, -.13, .024, .22); c.lineWidth = .006; c.strokeStyle = OUT; c.strokeRect(-.012, -.13, .024, .22); c.beginPath(); c.arc(0, -.15, .03, -.6 - HP, .6 - HP + TAU - 1.2); c.lineWidth = .016; c.stroke(); c.strokeStyle = '#c5cbd4'; c.lineWidth = .008; c.stroke(); });   // spanner
  B.band(.86, 1, SCAR); B.poly([[-.46, .93], [.46, .93], [0, .66]], SCAR, OUT, .006);                                                   // kerchief
  dots(B, [[0, .72], [-.1, .79], [.1, .79], [-.2, .86], [0, .86], [.2, .86], [-.32, .9], [.32, .9], [-1, .93], [1, .93], [-1.6, .95], [1.6, .95], [2.4, .95], [-2.4, .95], [Math.PI, .93]], .011, '#fbf0e0');
  for (const t of [[.85, .92], [1.05, .88]]) B.poly([[.75, .95], [t[0] + .12, t[1] - .02], [t[0] + .2, t[1] - .14], [.85, .9]], SCAR, OUT, .006);
  B.spot(.78, .93, c => { c.beginPath(); c.ellipse(0, 0, .03, .025, 0, 0, TAU); c.fillStyle = SCARD; c.fill(); c.lineWidth = .006; c.strokeStyle = OUT; c.stroke(); });
}
export const TANKER = {
  name: 'tanker', base: '#f3efe9', hairCol: '#3a2a20', brow: MOUD, browMin: 1, faceY: -.1, mouthY: -.64, eyeY: -.06,
  G: { ...G_STOUT }, bodyW: 1.6, top: .66, flare: 1.04, wp: egg(.42, .66), bow: .2,
  hat: tankHat, extra: flaps({ col: HELM, y0: .46, w: .34, h: .74, phone: '#3a3c44' }),
  hair(Hd) { nape(Hd, '#3a2a20', -.32, { top: .5 }); },
  face(c, E) { smear(c, -.55, -.12, 'rgba(104,84,66,.8)', .9); smear(c, -.45, -.02, 'rgba(60,46,36,.55)', .45); tache('walrus', MOU, MOUD)(c, E); },
  costume: tankerCostume,
  hand: ['#2a2628'], glove: { col: '#2a2628', cuff: '#1a1718', flare: .3 }, boot: { col: '#3d3856', sole: '#191726', lace: null },
  EX: { calm: { open: .5, browA: 1, smile: .1, mw: .12 }, deadpan: { open: .42, browA: 1, smile: 0, mw: .11 }, smile: { open: .45, browA: 1, browY: .05, smile: .9, mw: .17 } },
};

// rival officer: long steel-blue coat
function officerCostume(B) {
  const c = B.c;
  B.band(0, 1, COAT); B.vline(Math.PI, .02, .85, .006, 'rgba(30,45,70,.45)'); B.hline(.03, .008, COATD);
  for (const sg of [-1, 1]) B.vline(sg * 1.2, .02, .6, .006, 'rgba(240,246,255,.6)');
  openCollar(B, COATL, '#fdfcf8', '#1c1c22', .66, .22);
  B.poly([[.02, .12], [.3, .12], [.3, .7], [.02, .7]], null, COATD, .008);
  for (const v of [.6, .48, .36]) for (const s of [-1, 1]) button(B, s * .22, v, .021);
  B.poly([[.38, .7], [.62, .7], [.62, .74], [.38, .74]], COATL, COATD, .005);                                                              // breast pocket with three pens
  for (const [ph, col] of [[.43, '#d0382c'], [.5, '#2f5fa8'], [.57, BRASS]]) B.spot(ph, .76, c => { c.fillStyle = col; c.fillRect(-.009, -.01, .018, .05); c.lineWidth = .004; c.strokeStyle = OUT; c.strokeRect(-.009, -.01, .018, .05); });
  flapPocket(B, -.62, .26, .14, .1, COATL, COATD); flapPocket(B, .62, .26, .14, .1, COATL, COATD);
  B.poly([[-.72, .28], [-.66, .33], [-.6, .29], [-.55, .34], [-.5, .28]], '#fbf8f0', OUT, .004);                                         // pocket square
  B.band(.42, .47, COAT); B.panel(Math.PI - .5, Math.PI + .5, .42, .47, COATL, 6); for (const sg of [-1, 1]) button(B, Math.PI + sg * .35, .445, .015);   // half belt at the back
}
export const OFFICER = {
  name: 'officer', base: COAT, hairCol: BLOND, brow: BLONDD, browMin: 1, capShade: .56,
  G: { ...G_TALL, TL: .66 }, bodyW: 1.1, top: .9, flare: 1.08,
  hair(Hd) { slick(Hd, BLOND, BLONDL, BLONDD); },
  face(c, E) { monocle(c, OFFICER, -1); }, extra(Hd) { monoChain(Hd, -1); },
  costume: officerCostume,
  hand: ['#fdfdfb'], glove: { col: '#fdfdfb', cuff: '#e2e0da', flare: .3 }, boot: { col: '#2a2a32', sole: '#09090b', lace: null },
  EX: { calm: { open: .42, browA: 1, browAsym: .7, smile: .55, mouthX: .7, mw: .14 }, smug: { open: .36, browA: 1, browAsym: .9, smile: .85, mouthX: .9, mw: .16 }, laugh: { squint: 1, browA: 1, browY: .1, smile: 1, mopen: .8, teeth: 1, mw: .27 } },
};

// black side cap and the tank jacket (war officer and crew)
const sideHatK = col => mkHat({ e0: .56, h: .42, r0: .9, r1: .42, dome: .6, col, colD: '#0b0b0f', colL: '#5c5f6b', tilt: .28, k: .2 }, sideD, { fold: '#26272e' });
const headset = (Hd) => { const fx = Hd.fx, c = Hd.c;
  Hd.frame(cc => { { cc.beginPath(); cc.moveTo(-.98 + fx * .15, .05); cc.bezierCurveTo(-1.08, 1.4, 1.08, 1.4, .98 + fx * .15, .05); cc.lineWidth = .14; cc.strokeStyle = OUT; cc.lineCap = 'round'; cc.stroke(); cc.lineWidth = .06; cc.strokeStyle = '#8d93a0'; cc.stroke(); }
    for (const sg of [-1, 1]) { if (sideFar(Hd, sg)) continue; const x = sg * .98 + fx * .15; cc.beginPath(); cc.ellipse(x, -.08, .2, .32, 0, 0, TAU); cc.fillStyle = HELM; cc.fill(); cc.lineWidth = .08; cc.strokeStyle = OUT; cc.stroke();
      cc.beginPath(); cc.ellipse(x, -.08, .1, .18, 0, 0, TAU); cc.lineWidth = .03; cc.strokeStyle = 'rgba(255,255,255,.25)'; cc.stroke(); } }); };
function tankJacket(B, o = {}) {
  const c = B.c;
  B.band(0, .3, BRE); B.vline(0, 0, .29, .01, BRED); for (const sg of [-1, 1]) B.vline(sg * .7, .02, .28, .006, 'rgba(214,220,236,.55)');   // grey breeches
  B.band(.26, 1, JK); B.vline(Math.PI, .3, .85, .006, 'rgba(214,220,236,.35)');
  openCollar(B, JKL, SHIRTG, '#141418', .66, .2);
  B.poly([[.02, .3], [.28, .3], [.28, .74], [.02, .74]], null, JKD, .008);
  for (const v of [.62, .52]) for (const s of [-1, 1]) button(B, s * .2, v, .019, PEW, PEWD);
  flapPocket(B, -.52, .74, .12, .05, JKL, JKD);
  belt(B, .3, .38, '#3a2a1e', PEW, '#3a2a1e', 'rgba(230,214,180,.5)', 1.0);
}
export const OFFICER_WAR = {
  ...OFFICER, name: 'officer_war', base: JK, capShade: 0,
  hat: sideHatK(JK), hair(Hd) { Hd.side(-1, -.3, .5, .19, BLOND); Hd.side(1, -.3, .5, .19, BLOND); nape(Hd, BLOND, -.3, { colL: BLONDL }); },
  extra(Hd) { monoChain(Hd, -1); }, hairTop: headset,
  costume: tankJacket, glove: { col: '#aab0ba', cuff: '#8a909b', flare: .3 }, hand: ['#aab0ba'], boot: BOOT_TALL, bodyW: 1.12, top: .9, flare: 1.02,
};
// tank crewman (rank-and-file factory)
function tankCrew(v = {}) { const H = v.hair || HAIRS[0];
  return { name: 'tank_crew', base: JK, hairCol: H.col, brow: H.col, browMin: 1, mouthY: v.tache ? -.6 : -.52,
    G: { ...G_MID, th: G_MID.th + (v.leg || 0), sh: G_MID.sh + (v.leg || 0) }, bodyW: 1.2 * (v.bw || 1), top: .88, flare: 1.02,
    hat: sideHatK(JK), hair: sideHair(H.col, H.l, { y1: .5 }), face: faceExtras(v), hairTop: v.beard ? beard(v.beard, H.col, H.l) : undefined,
    costume: tankJacket, hand: ['#2c2c33'], glove: GL_BLACK, boot: BOOT_TALL, EX: { calm: { open: v.open ?? .7, browA: 1, smile: v.smile ?? .1, mw: .12 } } }; }
// face extras of a variant record: moustache, cheeks, freckles, stubble
function faceExtras(v) { const H = v.hair || HAIRS[0]; return (c, E) => { if (v.cheeks) cheeks(c, .35); if (v.freckles) freckles(c); if (v.stubble) stubble(c); if (v.tache) tache(v.tache, v.tacheCol || H.col, 'rgba(0,0,0,.3)', v.frost)(c, E); if (v.glasses) specs(c, {}, E); }; }
export const TANK_CREW = tankCrew();

// old mechanic: quilted padded jacket
function quiltedCostume(B) {
  const c = B.c;
  B.band(0, .14, TROU); B.band(.12, 1, QLT);
  for (let p = -3.1; p < 3.15; p += .24) { B.vline(p, .13, .97, .011, 'rgba(48,46,22,.42)'); B.vline(p + .03, .13, .97, .005, 'rgba(255,252,210,.28)'); }
  for (const v of [.4, .62, .84]) { c.setLineDash([.012, .01]); B.hline(v, .005, 'rgba(250,244,200,.7)'); c.setLineDash([]); }
  B.hline(.13, .012, QLTD); B.vline(.06, .13, .99, .012, QLTD);
  for (const v of [.3, .5, .7]) button(B, .1, v, .016, '#2b2823', '#111');
  B.spot(-.5, .62, c => { c.rotate(.12); c.fillStyle = '#a3925f'; c.fillRect(-.05, -.045, .1, .09); c.lineWidth = .006; c.strokeStyle = QLTD; c.strokeRect(-.05, -.045, .1, .09); c.setLineDash([.008, .006]); c.strokeStyle = 'rgba(60,50,30,.8)'; c.strokeRect(-.04, -.035, .08, .07); c.setLineDash([]); });
  B.band(.9, 1, QLTD);
}
export const MECHANIC_OLD = {
  name: 'mechanic_old', base: QLT, hairCol: GREYH, brow: '#7c7f8b', browMin: 1, mouthY: -.62, eyeY: -.02,
  G: { ...G_STOUT, th: .27, sh: .27, TL: .62 }, bodyW: 1.55, top: .62, flare: 1.05, wp: egg(.42, .62), bow: .35,
  hat: mkHat({ e0: .58, h: .22, r0: .98, r1: 1.16, dome: .32, col: CAPO, colD: CAPOD, colL: CAPOL, tilt: -.1, k: .2 }, flatD, { visor: CAPOD }),
  hair: sideHair(GREYH, '#f3f4f7', { y1: .55, k: .2 }),
  hairBack(Hd) { if (Hd.back > .5) fuzz(Hd, BEARD.full(Hd.fx * .2), GREYH, GREYHD); }, hairTop(Hd) { if (Hd.back <= .5) fuzz(Hd, BEARD.full(Hd.fx * .2), GREYH, GREYHD); },
  face(c, E) { cheeks(c, .3); tache('walrus', '#e9eaee', GREYHD, false, .78)(c, E); },
  costume: quiltedCostume,
  hand: ['#3a3430'], glove: { col: '#3a3430', cuff: '#2a2521', flare: .3 }, boot: { col: '#2a2830', sole: '#111', lace: null },
  EX: { calm: { open: .45, lidTilt: .1, browA: 1, browTilt: -.2, smile: -.1, mw: .12 }, smile: { open: .4, browA: 1, smile: .8, mw: .16 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// SEA WAR: the craftsman in three outfits, the naval rival, two admirals
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const craftHead = {   // short dark hair, round wire glasses, curved pipe
  hairCol: HAIRB, brow: '#2a1c13', browMin: 1, mouthY: -.55,
  face(c, E) { specs(c, CRAFTSMAN, E); }, extra: pipe,
};
function vestCostume(B) {
  const c = B.c;
  B.band(0, .26, CORD); for (let p = -3.1; p < 3.15; p += .07) B.vline(p, .01, .25, .007, 'rgba(40,20,8,.35)');                          // corduroy trousers
  B.band(.24, 1, SHRT); B.band(.25, .88, VMU); B.band(.25, .3, VRU); for (let p = -3.1; p < 3.15; p += .09) B.vline(p, .25, .3, .006, 'rgba(90,30,10,.5)');   // knitted vest, ribbed hem
  B.band(.42, .46, VCR); zig(B, .5, .03, .22, .022, VRU); B.band(.54, .58, VCR); zig(B, .64, .03, .22, .022, VRU);
  for (let p = -3.1; p < 3.15; p += .07) B.vline(p, .32, .86, .004, 'rgba(120,70,10,.25)');
  B.poly([[-.36, .88], [.36, .88], [0, .58]], SHRT, null); B.curve([[-.36, .88], [0, .58], [.36, .88]], .016, VRU);                        // V neck with the shirt and tie
  B.poly([[-.04, .97], [.04, .97], [.055, .7], [0, .63], [-.055, .7]], TIEG, OUT, .005); for (const v of [.75, .85]) B.hline(v, .006, 'rgba(255,255,255,.2)', -.05, .05);
  for (const sg of [-1, 1]) B.poly([[sg * .03, 1], [sg * .2, 1], [sg * .14, .88]], SHRT, OUT, .004);
}
export const CRAFTSMAN = {
  name: 'craftsman', base: SHRT, ...craftHead,
  G: { ...G_MID, TL: .6, th: .34, sh: .34 }, bodyW: 1.32, top: .78, flare: 1.04, wp: egg(.42, .72),
  hat: mkHat({ e0: .6, h: .22, r0: .98, r1: 1.14, dome: .3, col: TWD, colD: TWDD, colL: TWDL, tilt: -.1, k: .2 }, flatD, { tweed: [TWDD, TWDL], visor: TWDD }),
  hair: sideHair(HAIRB, HAIRBL, { y1: .55 }),
  costume: vestCostume,
  hand: ['#6b4a2e'], glove: { col: '#8a6a48', cuff: '#6b4a2e', flare: .25 }, boot: SHOE_BR,
  EX: { calm: { open: .55, browA: 1, smile: .05, mw: .11 }, smile: { open: .5, browA: 1, browY: .04, smile: .75, mw: .14 }, deadpan: { open: .45, browA: 1, smile: 0, mw: .1 } },
};
function battledress(B) {
  const c = B.c;
  B.band(0, 1, ABL); B.vline(0, 0, .26, .01, ABLDD); B.vline(Math.PI, .32, .85, .006, 'rgba(20,24,40,.35)');
  belt(B, .27, .33, ABLD, BRASS, ABLD);
  B.vline(.06, .33, .78, .012, ABLDD);
  for (const sg of [-1, 1]) { const p = sg * .42; B.poly([[p - .14, .5], [p + .14, .5], [p + .14, .7], [p - .14, .7]], null, ABLDD, .006); B.vline(p, .5, .68, .006, ABLDD);
    B.poly([[p - .16, .68], [p + .16, .68], [p + .16, .74], [p, .71], [p - .16, .74]], ABLD, OUT, .005); button(B, p, .705, .013); }
  openCollar(B, ABLL, RSH, TIEK, .7, .2);
}
export const AIRMAN = {
  ...CRAFTSMAN, name: 'airman', base: ABL,
  hat: mkHat({ e0: .56, h: .4, r0: .9, r1: .42, dome: .6, col: ABL, colD: ABLDD, colL: ABLL, tilt: .26, k: .2 }, sideD, { fold: ABLD, buttons: 1 }),
  costume: battledress, glove: { col: '#3c3a40', cuff: '#2a282e', flare: .25 }, hand: ['#3c3a40'], boot: { col: '#2c2c33', sole: '#0b0b0e', lace: '#888' },
};
function flyCostume(B) {
  const c = B.c;
  B.band(0, 1, LTH); B.band(0, .08, LTHD); B.vline(0, .08, .8, .012, OUT);
  B.panel(-1.15, 1.15, .36, .84, MAE, 18); for (const p of [-.9, -.5, -.15, .15, .5, .9]) B.vline(p, .37, .83, .01, MAED); B.hline(.36, .01, MAED, -1.15, 1.15); B.hline(.84, .01, MAED, -1.15, 1.15);   // life vest
  for (const sg of [-1, 1]) B.vline(sg * 1.15, .36, .84, .008, OUT);
  B.band(.4, .45, '#c99a1a'); B.spot(0, .425, c => { c.fillStyle = '#9aa0aa'; c.fillRect(-.03, -.025, .06, .05); c.lineWidth = .005; c.strokeStyle = OUT; c.strokeRect(-.03, -.025, .06, .05); });
  const EDGE = [[.04, .78], [.3, .8], [.8, .84], [1.5, .86]], edge = [];                                                                    // fleece collar
  for (const sg of [-1, 1]) { B.poly([[sg * .05, .99], ...EDGE.map(([p, v]) => [sg * p, v]), [sg * 1.5, .99]], FUR, null); for (let i = 0; i < EDGE.length - 1; i++) { const [p0, v0] = EDGE[i], [p1, v1] = EDGE[i + 1], n = Math.max(2, Math.round((p1 - p0) / .09)); for (let j = 0; j < n; j++) edge.push([sg * lerp(p0, p1, j / n), lerp(v0, v1, j / n)]); } }
  B.band(.86, 1, FUR); for (let i = 0; i < 16; i++) edge.push([1.55 + i / 15 * (TAU - 3.1), .86]);
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.lineWidth = .016; c.strokeStyle = OUT; c.stroke(); });
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.fillStyle = '#ecdcb2'; c.fill(); });
  B.band(.9, .99, '#ffffff'); B.hline(.9, .01, OUT); B.poly([[.08, .91], [.24, .91], [.3, .62], [.18, .6]], '#ffffff', OUT, .01);              // white silk scarf
}
export const AIRMAN_FLY = {
  ...CRAFTSMAN, name: 'airman_fly', base: LTH, faceY: -.1, mouthY: -.56,
  G: { ...CRAFTSMAN.G, bootK: 1.1 },
  hat: mkHat({ e0: .5, h: .22, r0: .98, r1: .9, dome: .72, col: LTH, colD: LTHD, colL: LTHL, tilt: -.06, k: .17 }, flyD, { rim: '#4c505b', lens: '#9fc6d6' }),
  hair(Hd) { nape(Hd, HAIRB, -.3, { top: .6 }); }, extra: (Hd, S) => { flaps({ col: LTH, trim: FUR })(Hd, S); pipe(Hd, S); },
  costume: flyCostume, glove: { col: '#5a3a24', cuff: FUR, flare: .35 }, hand: ['#5a3a24'], boot: { col: '#5a3a24', sole: '#2b211c', lace: null },
};
function navyCoat(B, o) {
  const { col, colL, colD, btn, btnD, n = 4, rings = 0, ringCol = btn, shirt = '#fbfaf6', tie = '#15151b', trou } = o;
  B.band(0, 1, col); B.vline(Math.PI, .02, .8, .007, 'rgba(0,0,0,.4)'); B.hline(.03, .008, colD);
  if (trou) B.band(0, .16, trou);
  const vs = Array.from({ length: n }, (_, i) => .26 + i * (n > 3 ? .12 : .15)); dblBreast(B, vs, .24, btn, btnD, .02, colD);
  openCollar(B, colL, shirt, tie, .64, .24);
  for (const sg of [-1, 1]) B.poly([[sg * .62, .22], [sg * .98, .22], [sg * .98, .27], [sg * .62, .27]], colD, OUT, .005);
  for (let i = 0; i < rings; i++) for (const sg of [-1, 1]) B.hline(.1 + i * .035, .01, ringCol, sg * .45 - .25, sg * .45 + .25);
}
const peakHat = (o, deco) => mkHat({ e0: .6, h: .36, r0: .92, r1: 1.14, bandH: .17, tilt: .08, k: .24, ...o }, peakD, deco);
export const OFFICER_NAVY = {
  ...OFFICER, name: 'officer_navy', base: NAVY, capShade: 0,
  hat: peakHat({ col: CAPW, colD: CAPWD, colL: '#ffffff', band: CAPB }, {}),
  hair(Hd) { Hd.side(-1, -.3, .5, .19, BLOND); Hd.side(1, -.3, .5, .19, BLOND); nape(Hd, BLOND, -.3, { colL: BLONDL }); },
  costume: B => navyCoat(B, { col: NAVY, colL: NAVYL, colD: NAVYD, btn: GOLD, btnD: GOLDD, n: 4 }),
};
export const ADMIRAL_UK = {
  name: 'admiral_uk', base: '#27365c', hairCol: '#f2f0ea', brow: '#c9c6bd', browMin: 1, mouthY: -.66, eyeY: -.04,
  G: { ...G_BARREL }, bodyW: 1.5, top: .72, flare: 1.0, wp: egg(.45, .7),
  hat: peakHat({ col: '#f4f2ec', colD: '#c9c5bd', colL: '#ffffff', band: '#1a2238' }, { cord: GOLD, trim: GOLD, badge: anchorBadge }),
  hair: sideHair('#f2f0ea', '#ffffff', { y1: .55, k: .16, nY: -.45 }),
  face(c, E) { tache('walrus', '#f2f0ea', '#b9b6ae', false, 1.3)(c, E); },
  costume(B) { navyCoat(B, { col: '#27365c', colL: '#34467a', colD: '#1b2644', btn: '#e2b64a', btnD: GOLDD, n: 3, rings: 3, trou: '#1c2540' }); boards(B, GOLD, GOLDD); },
  hand: ['#f1eee6'], glove: { col: '#f1eee6', cuff: '#e2b64a', flare: .35 }, boot: BOOT_BLK,
  EX: { calm: { open: .55, browA: 1, browY: .02, smile: .35, mw: .14 }, proud: { open: .45, browA: 1, browY: .06, browTilt: -.15, smile: .9, mw: .18 } },
};
export const ADMIRAL_DE = {
  ...ADMIRAL_UK, name: 'admiral_de', base: '#66707b', hairCol: '#3a3229', brow: '#3a3229', mouthY: -.52,
  hat: peakHat({ col: '#2b3037', colD: '#15181d', colL: '#4a515b', band: '#aab2bb' }, { cord: SILV, trim: SILV, badge: cockade(SILV, '#5a616b', SILV), shadeA: .3 }),
  hair: sideHair('#3a3229', '#5a4e42', { y1: .55, k: .17 }),
  face(c, E) { specs(c, ADMIRAL_DE, E); },
  costume(B) { navyCoat(B, { col: '#66707b', colL: '#7d8792', colD: '#4d565f', btn: '#c9ced4', btnD: SILVD, n: 3, rings: 2, shirt: '#f3f1ea', tie: '#1a1a1e', trou: '#3d444c' }); boards(B, SILV, SILVD); },
  hand: ['#2a2c30'], glove: { col: '#2a2c30', cuff: '#c9ced4', flare: .3 },
  EX: { calm: { open: .6, browA: 1, smile: .25, mw: .13 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// WINTER WAR
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
function snowsuit(B) {
  const c = B.c;
  B.band(0, 1, SNOW);
  for (const [p0, v0, p1, v1] of [[-.6, .7, -.55, .45], [.55, .72, .6, .48], [-.4, .3, -.45, .05], [.35, .3, .42, .06], [Math.PI - .5, .8, Math.PI - .55, .5]]) seg(B, p0, v0, p1, v1, .008, 'rgba(86,108,150,.4)', 4);
  B.vline(0, .46, .92, .008, 'rgba(70,90,130,.5)'); for (const v of [.85, .74, .63]) button(B, .06, v, .016, '#d6d0c0', '#8a8474');
  strap(B, '#59483a', 1, .06, .4);                                                                                                         // rifle sling across the chest
  B.band(.43, .47, SNOWD); B.hline(.43, .005, 'rgba(70,90,130,.5)'); B.hline(.47, .005, 'rgba(70,90,130,.5)');
  B.spot(0, .45, c => { c.beginPath(); c.arc(0, 0, .02, 0, TAU); c.fillStyle = SNOWD; c.fill(); c.lineWidth = .005; c.strokeStyle = OUT; c.stroke(); c.beginPath(); c.moveTo(0, -.01); c.quadraticCurveTo(-.03, -.05, -.02, -.09); c.moveTo(0, -.01); c.quadraticCurveTo(.025, -.05, .035, -.08); c.lineWidth = .006; c.strokeStyle = '#4c5870'; c.stroke(); });
}
export const SNIPER_WHITE = {
  name: 'sniper_white', base: SNOW, hairCol: '#f1ede3', brow: '#6f4b30', browMin: 1, capShade: .55, faceY: -.05,
  G: { ...G_SMALL }, bodyW: 1.28, top: .82, flare: 1.04,
  ...hood({ col: '#f1ede3', fold: 'rgba(86,108,150,.4)', strings: 1, rimShade: 'rgba(70,95,140,.25)' }),
  costume: snowsuit,
  hand: ['#ebe6d8'], mitten: { col: '#ebe6d8', cuff: '#d2ccbc', knit: '#ffffff' }, boot: { col: '#6f6b67', sole: '#5b5651', lace: null },
  EX: { calm: { open: .46, browA: 1, smile: .05, mw: .1 }, deadpan: { open: .4, browA: 1, smile: 0, mw: .09 }, smile: { open: .42, browA: 1, smile: .7, mw: .14 } },
};
const furHat = (pal, o = {}) => mkHat({ e0: .45, h: .52, r0: 1.04, r1: 1.0, dome: .62, col: pal.col, colD: pal.dark, colL: pal.light, tilt: o.tilt ?? .04, k: .2 }, furD, { pal, ...o });
const fiCockade = cockade('#f4f2ec', '#2f5fa8', '#f4f2ec');
function fiTunic(B) {
  B.band(0, 1, FINN); B.vline(Math.PI, .05, .85, .006, 'rgba(0,0,0,.3)'); B.vline(0, .05, .88, .01, 'rgba(0,0,0,.36)');
  for (const v of [.84, .72, .6, .48, .2]) button(B, .03, v, .016, '#5a6068', '#2a2e33');
  for (const sg of [-1, 1]) { flapPocket(B, sg * .42, .74, .13, .12, FINND, OUT, ['#5a6068', '#2a2e33']); flapPocket(B, sg * .52, .24, .15, .12, FINND, OUT); }
  strap(B, LEA, -1, .055, .4); belt(B, .36, .43, LEA, BRASS, LEA);
  standCollar(B, FINND, '#3d6b4a'); boards(B, FINND, OUT, BRASS);
}
export const OFFICER_FI = {
  name: 'officer_fi', base: FINN, hairCol: '#d6b266', brow: '#9a7a38', browMin: 1, mouthY: -.6, faceY: -.06,
  G: { ...G_TALL }, bodyW: 1.15, top: .88, flare: 1.0,
  hat: furHat(FURG, { badge: fiCockade }), hair: sideHair('#d6b266', '#f3dea2', { y1: .5, k: .2 }),
  face(c, E) { tache('handle', '#d6b266', '#9a7a38')(c, E); },
  costume: fiTunic,
  hand: ['#5a4030'], glove: { col: '#5a4030', cuff: '#3e2c20', flare: .3 }, boot: BOOT_TALL,
  EX: { calm: { open: .5, lidTilt: .1, browA: 1, smile: .2, mw: .12 } },
};
function fiCoat(B) {
  B.band(0, 1, FINN); B.vline(0, .05, .9, .01, 'rgba(0,0,0,.36)'); for (const s of [-1, 1]) seg(B, s * .6, .45, s * .66, .05, .008, 'rgba(0,0,0,.22)', 4);
  for (const v of [.8, .68, .56]) for (const s of [-1, 1]) button(B, s * .14, v, .017, '#5a6068', '#2a2e33');
  belt(B, .42, .49, LEA, '#8f959c', LEA); standCollar(B, FINND, null, .88);
  for (const s of [-1, 1]) button(B, Math.PI + s * .12, .5, .015, '#5a6068', '#2a2e33');
}
function soldierFi(v = {}) { const H = v.hair || HAIRS[3];
  return { name: 'soldier_fi', base: FINN, hairCol: H.col, brow: H.col, browMin: 1, mouthY: v.tache ? -.6 : -.52, faceY: -.06,
    G: { ...G_MID, th: G_MID.th + (v.leg || 0), sh: G_MID.sh + (v.leg || 0) }, bodyW: 1.25 * (v.bw || 1), top: .84, flare: 1.04,
    hat: furHat(FURG, { badge: fiCockade }), hair: sideHair(H.col, H.l, { y1: .5, k: .18 }), face: faceExtras(v), hairTop: v.beard ? beard(v.beard, H.col, H.l) : undefined,
    costume: fiCoat, hand: ['#5a4030'], glove: { col: '#5a4030', cuff: '#3e2c20', flare: .3 }, boot: BOOT_TALL,
    EX: { calm: { open: v.open ?? .7, browA: 1, smile: v.smile ?? .05, mw: .11 } } }; }
export const SOLDIER_FI = soldierFi();
function suCoat(col, dk, o = {}) { return B => {
  B.band(0, 1, col); seg(B, .03, .99, .17, .62, .014, 'rgba(0,0,0,.42)', 5); seg(B, .17, .62, .12, .02, .014, 'rgba(0,0,0,.42)', 5);        // hook closure, overlapped front
  for (const s of [-1, 1]) seg(B, s * .62, .45, s * .7, .05, .008, 'rgba(0,0,0,.22)', 4);
  if (o.officer) { for (const v of [.8, .67, .54]) for (const s of [-1, 1]) button(B, s * .14 + .06, v, .018); strap(B, LEA, -1, .055, .42); belt(B, .4, .47, LEA, BRASS, LEA); }
  else { strap(B, CANVAS, 1, .05, .36, 'rgba(60,50,20,.6)'); belt(B, .4, .46, CANVAS, BRASS, CANVAS, 'rgba(60,50,20,.6)'); B.poly([[-.82, .36], [-.5, .36], [-.5, .2], [-.82, .2]], '#9c8c62', OUT, .006); B.hline(.3, .006, 'rgba(0,0,0,.4)', -.82, -.5); }
  standCollar(B, dk, '#a8283c', .88);
  if (o.cape) { B.band(.72, 1, '#f1ede3'); for (let p = -Math.PI; p < Math.PI; p += .32) B.poly([[p, .73], [p + .32, .73], [p + .16, .62]], '#f1ede3', null);
    for (let p = -Math.PI; p < Math.PI; p += .32) { seg(B, p, .73, p + .16, .62, .01, OUT, 2); seg(B, p + .16, .62, p + .32, .73, .01, OUT, 2); } seg(B, -.5, .95, -.45, .76, .008, 'rgba(86,108,150,.45)', 3); seg(B, .5, .95, .45, .76, .008, 'rgba(86,108,150,.45)', 3);
    B.spot(0, .95, c => { c.beginPath(); c.arc(0, 0, .025, 0, TAU); c.fillStyle = '#f1ede3'; c.fill(); c.lineWidth = .006; c.strokeStyle = OUT; c.stroke(); }); }
}; }
const budHat = mkHat({ e0: .45, h: .48, r0: 1.02, r1: .64, dome: 1.15, col: CLOTH, colD: CLOTHD, colL: CLOTHL, tilt: .03, k: .2 }, budD);
function soldierSu(v = {}) { const H = v.hair || HAIRS[4];
  return { name: 'soldier_su', base: KHAKI, hairCol: H.col, brow: H.col, browMin: 1, mouthY: v.tache ? -.6 : -.52, faceY: -.04,
    G: { ...G_MID, th: G_MID.th + (v.leg || 0), sh: G_MID.sh + (v.leg || 0) }, bodyW: 1.25 * (v.bw || 1), top: .84, flare: 1.06,
    hat: v.ushanka ? furHat(FURS, { badge: redStar(.9), frost: v.frost }) : budHat, hair: sideHair(H.col, H.l, { y1: .45, k: .16 }), face: faceExtras(v), hairTop: v.beard ? beard(v.beard, H.col, H.l) : undefined,
    costume: suCoat(v.coat || KHAKI, KHAKID), hand: ['#4a3a2a'], glove: { col: '#6a6050', cuff: '#4a4234', flare: .3 }, boot: BOOT_TALL,
    EX: { calm: { open: v.open ?? .7, browA: 1, smile: v.smile ?? .05, mw: .11 } } }; }
export const SOLDIER_SU = soldierSu();
export const SOLDIER_SU_WINTER = { ...soldierSu({ ushanka: 1, frost: 1, tache: 'full', tacheCol: '#d3d7dc', coat: '#85744a', open: .5 }), name: 'soldier_su_winter' };
export const OFFICER_SU = {
  name: 'officer_su', base: SOVOFF, hairCol: '#3e2a1a', brow: '#2c2018', browMin: 1, mouthY: -.54,
  G: { ...G_TALL, TL: .64, th: .37, sh: .37 }, bodyW: 1.22, top: .82, flare: 1.08,
  hat: peakHat({ col: '#6a6747', colD: '#45432c', colL: '#8c8a68', band: '#c62a2c', bandH: .16 }, { visor: '#1a191d', badge: starBadge, by: .1 }),
  hair: sideHair('#3e2a1a', '#6e4a30', { y1: .5 }),
  costume(B) { suCoat(SOVOFF, SOVOFFD, { officer: 1 })(B); B.spot(0, .7, c => { for (const s of [-1, 1]) { c.fillStyle = '#2b2d33'; c.fillRect(s * .04 - .03, -.06, .06, .11); c.lineWidth = .006; c.strokeStyle = OUT; c.strokeRect(s * .04 - .03, -.06, .06, .11); c.beginPath(); c.ellipse(s * .04, -.06, .028, .01, 0, 0, TAU); c.fillStyle = '#7fb4e6'; c.fill(); } });
    B.curve([[-.3, .98], [-.12, .82], [-.05, .76]], .006, '#2a2420'); B.curve([[.3, .98], [.12, .82], [.05, .76]], .006, '#2a2420'); },
  hand: ['#3a2a20'], glove: { col: '#3a2a20', cuff: '#241a14', flare: .3 }, boot: BOOT_TALL,
  EX: { calm: { open: .55, lidTilt: .3, browA: 1, browTilt: .35, smile: -.25, mw: .12 }, angry: { open: .65, lidTilt: .95, browA: 1, browTilt: 1, browY: -.08, smile: -.9, mw: .15 } },
};
export const HUNTER_SU = {
  name: 'hunter_su', base: BROWNC, hairCol: '#6f4b30', brow: '#3e2a1a', browMin: 1, faceY: -.06,
  G: { ...G_MID }, bodyW: 1.3, top: .84, flare: 1.06,
  hat: furHat(FURT, { badge: redStar(.9) }), extra: flaps({ col: FURT.col, fur: FURT, y0: .5, w: .36, h: .66 }),
  hair(Hd) { nape(Hd, '#6f4b30', -.3, { top: .5 }); },
  costume: suCoat(BROWNC, BROWND, { cape: 1 }),
  hand: ['#ebe6d8'], mitten: { col: '#ebe6d8', cuff: '#d2ccbc', knit: '#ffffff' }, boot: { col: '#6f6b67', sole: '#5b5651', lace: null },
  EX: { calm: { open: .4, lidTilt: .18, browA: 1, browAsym: .5, smile: .45, mouthX: .7, mw: .13 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// FORTRESS (early 1800s): the guard at four ages, the old guard, general, commander, soldiers, spy, cook
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
const shako = (o = {}) => mkHat({ e0: .62, h: 1.0, r0: .82, r1: .96, col: o.worn > .5 ? '#302e33' : SHK, colD: '#0b0b0f', colL: '#3c3c4a', tilt: o.tilt ?? .03, k: .2 }, shakoD,
  { plume: 'full', plate: 'crown', ...o, gold: o.worn > .5 ? '#b3913f' : GOLD, plumeCol: o.worn > .5 ? '#9a4038' : '#bd2443' });
// crimson fortress tunic. o: col, fade, dark, wear 0–1, strap, btn, belt, collar, straps [-1, 1], patches [[phi, v, w, h, rot, col]], bag
function tunic(o = {}) { return B => {
  const c = B.c, col = o.col || TUN, w = o.wear || 0, strapC = o.strap || WBELT, btn = o.btn || GOLD;
  B.band(0, 1, col); quilt(B, .02, .98, .3, .004, 'rgba(30,0,14,.2)', 1.0);
  if (w) for (let i = 0; i < 14 * w; i++) { const ph = (hash(i * 3.3) - .5) * 5.8, v = .1 + .8 * hash(i * 5.7); B.spot(ph, v, c => { c.beginPath(); c.ellipse(0, 0, .05 + .04 * hash(i), .03, hash(i * 2) * 3, 0, TAU); c.fillStyle = i % 3 ? o.fade : 'rgba(70,45,30,.25)'; c.globalAlpha = .7; c.fill(); }); }
  B.vline(0, .02, .3, .012, 'rgba(0,0,0,.32)');
  for (const [ph, v, ww, hh, rot, pc] of o.patches || []) B.spot(ph, v, c => { c.rotate(rot); c.fillStyle = pc; c.fillRect(-ww / 2, -hh / 2, ww, hh); c.lineWidth = .005; c.strokeStyle = OUT; c.strokeRect(-ww / 2, -hh / 2, ww, hh); c.setLineDash([.007, .006]); c.lineWidth = .003; c.strokeStyle = 'rgba(255,255,255,.7)'; c.strokeRect(-ww / 2 + .008, -hh / 2 + .008, ww - .016, hh - .016); c.setLineDash([]); });
  for (const v of [.84, .7, .56, .44]) for (const s of [-1, 1]) button(B, s * .12, v, .017, btn, GOLDD);
  crossBelts(B, strapC, o.straps || [-1, 1], .11, .32);
  belt(B, .27, .34, o.belt || strapC, btn, o.belt || strapC, 'rgba(40,40,60,.7)');
  for (const s of [-1, 1]) button(B, Math.PI + s * .12, .37, .016, btn, GOLDD);
  standCollar(B, o.collar || FNAVY, null, .9); B.hline(.9, .01, btn);
  if (o.bag) { strap(B, o.bag.strap, 1, .05, .3); B.poly([[-.95, .34], [-.55, .34], [-.57, .12], [-.93, .12]], o.bag.col, OUT, .006); B.poly([[-.97, .35], [-.53, .35], [-.56, .24], [-.94, .24]], o.bag.flap, OUT, .005); button(B, -.75, .25, .012); }
}; }
const fortBase = { base: TUN, legCol: FLEG, browMin: 1, G: { ...G_SLIM }, bodyW: 1.2, top: .86, flare: 1.0, hand: ['#f6f3ec'], glove: GL_WHITE, boot: BOOT_BLK };
const BROWNH = { col: '#6f4b30', l: '#a37c57' }, WHTH = { col: '#e2ded7', l: '#ffffff', d: '#9c969c' }, GREYF = { col: '#a09c96', l: '#d4d0c9', d: '#625e5b' };
export const GUARD_YOUNG = {
  ...fortBase, name: 'guard_young', hairCol: BROWNH.col, brow: '#3e2a1a', eyeS: 1.14,
  hat: shako({ tilt: -.03 }), hair: sideHair(BROWNH.col, BROWNH.l, { y1: .6, k: .22 }), hairTop(Hd) { tufts(Hd, BROWNH.col, BROWNH.l, .3); },
  costume: tunic({ col: '#b3244c' }),
  EX: { calm: { open: .8, browA: 1, browY: -.02, smile: .45, mouthX: .5, mw: .13 }, proud: { open: .6, browA: 1, browY: .06, smile: .9, mw: .17 } },
};
export const GUARD_30 = {
  ...GUARD_YOUNG, name: 'guard_30', mouthY: -.6,
  hairTop: undefined, face(c, E) { tache('handle', BROWNH.col, '#3e2a1a')(c, E); }, costume: tunic({ col: '#a82549' }),
  EX: { calm: { open: .7, browA: 1, smile: .1, mw: .12 } },
};
export const GUARD_45 = {
  ...GUARD_YOUNG, name: 'guard_45', mouthY: -.6, hairTop: beard('short', '#7b5a40', '#bdb9b2'),
  hat: shako({ worn: .45 }), hair: sideHair('#7b5a40', '#bdb9b2', { y1: .55 }),
  face(c, E) { bags(c, GUARD_45, .6); wrinkles(c, 2); tache('full', '#7b5a40')(c, E); },
  costume: tunic({ col: '#a8434c', fade: '#c98f88', wear: .5, strap: '#ece5d2' }),
  EX: { calm: { open: .55, browA: 1, browTilt: -.15, smile: -.1, mw: .12 }, tired: { open: .32, browA: 1, browTilt: -.5, smile: -.45, mopen: .2, mw: .1 } },
};
const baldWhite = { hairCol: WHTH.col, brow: '#9c969c',
  hairBack(Hd) { for (const sg of [-1, 1]) if (sideFar(Hd, sg)) earTuft(WHTH.col, WHTH.d)(Hd, sg); },
  hair(Hd) { nape(Hd, WHTH.col, -.4, { top: .2, colL: '#ffffff' }); } };
export const GUARD_OLD = {
  ...GUARD_YOUNG, ...baldWhite, name: 'guard_old', mouthY: -.6, eyeS: 1.08,
  hat: shako({ worn: 1, dent: 1, plume: 'broken', tilt: .06 }),
  hairTop(Hd) { for (const sg of [-1, 1]) if (!sideFar(Hd, sg)) earTuft(WHTH.col, WHTH.d)(Hd, sg); beard('long', WHTH.col, WHTH.d)(Hd); },
  face(c, E) { bags(c, GUARD_OLD, .8); wrinkles(c, 3); tache('droop', WHTH.col, WHTH.d)(c, E); },
  costume: tunic({ col: '#a4523f', fade: '#c9937c', wear: 1, strap: '#e3d5a3', btn: '#b9923c', patches: [[-.3, .62, .1, .09, -.15, '#b98f5c'], [.27, .2, .09, .08, .2, '#8a4a3a']] }),
  EX: { calm: { open: .48, browA: 1, browTilt: -.25, smile: -.1, mw: .11 }, yell: { open: .9, lidTilt: .5, browA: 1, browTilt: .7, smile: -.2, mopen: 1, teeth: 1, mw: .26 } },
};
export const GUARD_VETERAN = {
  ...GUARD_OLD, name: 'guard_veteran', G: { ...G_SLIM, th: .33, sh: .33 }, bodyW: 1.25,
  hat: shako({ worn: 1, dent: 1, plume: null, tilt: .1 }),
  hairTop(Hd) { for (const sg of [-1, 1]) if (!sideFar(Hd, sg)) earTuft(WHTH.col, WHTH.d, 1.3)(Hd, sg); beard('belt', WHTH.col, WHTH.d)(Hd); },
  costume: tunic({ col: '#9a5747', fade: '#c39a84', wear: 1, strap: '#e0d2a2', btn: '#b9923c', straps: [-1], belt: '#8a6a45', patches: [[.26, .7, .1, .09, .12, '#b98f5c'], [-.3, .2, .1, .09, -.2, '#7d4a3c']], bag: { col: '#b9a87c', flap: '#a6956c', strap: '#8a6a45' } }),
  EX: { calm: { open: .45, browA: 1, browTilt: -.35, smile: .25, mw: .12 } },
};
export const GENERAL = {
  name: 'general', base: '#27305a', hairCol: WHTH.col, brow: '#c9c6c0', browMin: 1, mouthY: -.6, legCol: '#1d2240',
  G: { ...G_SHORTWIDE, th: .31, sh: .31 }, bodyW: 1.42, top: .8, flare: 1.05,
  hat: mkHat({ e0: .6, h: .3, r0: .8, r1: .74, dome: .4, col: '#1f1e24', colD: '#0b0b0e', colL: '#3c3c46', tilt: .05, k: .2 }, bicorneD),
  hair: sideHair(WHTH.col, '#ffffff', { y1: .5, k: .14 }),
  face(c, E) { tache('curl', WHTH.col, WHTH.d)(c, E); },
  costume(B) {
    B.band(0, 1, '#27305a'); B.vline(0, .06, .86, .012, 'rgba(0,0,0,.4)'); B.band(.03, .07, GOLD); B.hline(.03, .006, OUT); B.hline(.07, .006, OUT);
    for (const v of [.82, .7, .58, .46]) for (const s of [-1, 1]) button(B, s * .1, v, .017, GOLD, GOLDD);
    B.poly([[-.88, 1], [-.56, 1], [.72, .36], [.42, .36]], '#bd2443', OUT, .006); B.poly([[Math.PI + .6, 1], [Math.PI + .9, 1], [Math.PI - .4, .36], [Math.PI - .7, .36]], '#bd2443', OUT, .006);   // red sash
    for (let i = 0; i < 5; i++) B.spot(.2 + i * .07, .78, c => { c.fillStyle = ['#c9272f', '#2f5fa8', '#3f8a4a', '#d8a93a', '#f3efe4'][i]; c.fillRect(-.012, 0, .024, .04); c.lineWidth = .004; c.strokeStyle = OUT; c.strokeRect(-.012, 0, .024, .04); c.beginPath(); c.arc(0, -.012, .014, 0, TAU); c.fillStyle = GOLD; c.fill(); c.stroke(); });
    B.band(.34, .42, '#bd2443'); B.hline(.34, .006, OUT); B.hline(.42, .006, OUT); B.poly([[.42, .38], [.55, .38], [.6, .2], [.48, .22]], '#bd2443', OUT, .006);
    standCollar(B, FNAVY, null, .9); B.hline(.905, .012, GOLD); epaulettes(B, GOLD, GOLDD, 7, .07);
  },
  hand: ['#f6f3ec'], glove: GL_WHITE, boot: BOOT_BLK,
  EX: { calm: { open: .5, lidTilt: .12, browA: 1, browTilt: .22, smile: -.05, mw: .13 }, proud: { open: .4, browA: 1, browY: .08, browTilt: -.2, smile: .9, mw: .19 } },
};
export const GENERAL_NIGHT = {
  ...baldWhite, name: 'general_night', base: '#f4f1ea', mouthY: -.6,
  G: { ...G_SHORTWIDE, th: .31, sh: .31 }, bodyW: 1.32, top: .8, flare: 1.12,
  hat: mkHat({ e0: .45, h: .32, r0: 1.04, r1: .8, dome: .8, col: '#f3f0e8', colD: '#cfcbd6', colL: '#ffffff', tilt: .12, k: .2 }, nightD),
  hairTop(Hd) { for (const sg of [-1, 1]) if (!sideFar(Hd, sg)) earTuft(WHTH.col, WHTH.d)(Hd, sg); },
  face(c, E) { bags(c, GENERAL_NIGHT, .8); tache('droop', WHTH.col, WHTH.d)(c, E); for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(sg * .12, .3 + E.browY); c.quadraticCurveTo(sg * .3, .42 + E.browY, sg * .5, .3 + E.browY - E.browTilt * .06); c.lineWidth = .1; c.strokeStyle = OUT; c.lineCap = 'round'; c.stroke(); c.lineWidth = .06; c.strokeStyle = WHTH.col; c.stroke(); } },
  costume(B) { B.band(0, 1, '#f4f1ea'); for (const p of [-.6, -.25, .3, .65, Math.PI - .4, Math.PI + .4]) seg(B, p * .8, .75, p * 1.1, .02, .008, 'rgba(120,115,140,.34)', 5);
    B.vline(0, .5, .95, .008, 'rgba(60,55,75,.5)'); for (const v of [.88, .76, .64]) button(B, .04, v, .014, '#ffffff', '#b8b4c0');
    for (const sg of [-1, 1]) B.poly([[0, .98], [sg * .2, 1], [sg * .24, .9], [sg * .06, .9]], '#f4f1ea', OUT, .005); },
  hand: ['#f6f3ec'], glove: { col: '#f3efe6', cuff: '#e6e0d4', flare: .2 }, boot: { col: '#c9a26a', sole: '#7a5a34', lace: null }, browMin: 0,
  EX: { calm: { open: .4, browA: 0, smile: -.2, mw: .1 }, scared: { wide: 1, browA: 0, smile: -.3, mopen: .5, teeth: 2, mw: .22, sweat: 1 } },
};
export const COMMANDER = {
  name: 'commander', base: '#31573d', hairCol: GREYF.col, brow: GREYF.d, browMin: 1, mouthY: -.54,
  G: { ...G_MID }, bodyW: 1.28, top: .84, flare: 1.04,
  hat: peakHat({ col: '#2f5a3c', colD: '#1c3a26', colL: '#4c7a5a', band: '#1f3d29', r1: 1.08 }, { badge: (c, R) => crownBadge(c, R * .13, '#dde1e6', '#7d848d'), by: .32 }),
  hair: sideHair(GREYF.col, GREYF.l, { y1: .55 }),
  hairTop(Hd) { for (const sg of [-1, 1]) if (!sideFar(Hd, sg)) fuzz(Hd, [[sg * .86 + Hd.fx * .2, -.25, .16, .38, sg * .1, 8, .2, 5 + sg]], GREYF.col, GREYF.d); },
  face(c, E) { bags(c, COMMANDER, .45); wrinkles(c, 1); monocle(c, COMMANDER, 1); }, extra(Hd) { monoChain(Hd, 1); },
  costume(B) { B.band(0, 1, '#31573d'); B.vline(0, .08, .88, .012, 'rgba(0,0,0,.4)'); for (const v of [.82, .7, .58, .46, .2]) for (const s of [-1, 1]) button(B, s * .1, v, .016, SILV, SILVD);
    for (const s of [-1, 1]) B.hline(.24, .008, 'rgba(0,0,0,.4)', s * .3, s * .7); belt(B, .33, .4, '#6b4a2e', SILV, '#6b4a2e'); standCollar(B, '#f3efe4', null, .9); },
  hand: ['#2a2a32'], glove: { col: '#4a3a2e', cuff: '#31261d', flare: .3 }, boot: BOOT_BLK,
  EX: { calm: { open: .5, browA: 1, browAsym: .35, smile: -.05, mw: .12 } },
};
// fortress rank-and-file factory (recruit, stout soldier, moustached soldier are three of its variants)
function fortressSoldier(v = {}) { const H = v.hair || BROWNH;
  return { ...fortBase, name: 'fortress_soldier', hairCol: H.col, brow: H.col, mouthY: v.tache ? -.6 : -.52, eyeS: v.eyeS || 1.06,
    G: { ...G_SLIM, th: G_SLIM.th + (v.leg || 0), sh: G_SLIM.sh + (v.leg || 0) }, bodyW: 1.2 * (v.bw || 1),
    hat: shako({ tilt: v.tilt ?? 0 }), hair: sideHair(H.col, H.l, { y1: .6, k: .2 }), face: faceExtras(v), hairTop: v.beard ? beard(v.beard, H.col, H.l) : undefined,
    costume: tunic({ col: '#ad244c' }), EX: { calm: { open: v.open ?? .7, browA: 1, browTilt: v.browTilt ?? 0, smile: v.smile ?? .05, mw: .12 } } }; }
export const RECRUIT = { ...fortressSoldier({ hair: { col: '#c4622a', l: '#eba05e' }, glasses: 1, leg: .03, bw: .92, open: .75, browTilt: -.6, smile: -.5, tilt: -.05 }), name: 'recruit' };
export const SOLDIER_STOUT = { ...fortressSoldier({ hair: { col: '#93704a', l: '#c09a6e' }, cheeks: 1, leg: -.05, bw: 1.25, open: .6, smile: .45 }), name: 'soldier_stout', G: { ...G_SHORTWIDE } };
export const SOLDIER_TACHE = { ...fortressSoldier({ hair: { col: '#2c2725', l: '#5e524b' }, tache: 'walrus', open: .45, browTilt: .45, smile: -.2 }), name: 'soldier_tache' };
export const SPY = {
  name: 'spy', base: '#8b7d6c', hairCol: '#8b7d6c', brow: OUT, browMin: 1, capShade: .55, mouthY: -.56,
  G: { ...G_MID, th: .33, sh: .33, TL: .66 }, bodyW: 1.3, top: .84, flare: 1.14,
  ...hood({ col: '#8b7d6c', fold: 'rgba(45,35,25,.4)' }),
  costume(B) { B.band(0, 1, '#8b7d6c'); for (const p of [-.6, -.3, .35, .62, Math.PI - .5, Math.PI + .5]) seg(B, p * .7, .8, p * 1.15, .02, .01, 'rgba(45,35,25,.38)', 5);
    seg(B, .04, 1, -.03, .5, .014, 'rgba(30,22,16,.6)', 4); seg(B, -.03, .5, .05, 0, .014, 'rgba(30,22,16,.6)', 4); button(B, .02, .8, .022, '#b08a2e', '#5a4418');
    strap(B, '#5a4028', 1, .045, .3); B.poly([[-.95, .34], [-.58, .34], [-.6, .1], [-.93, .1]], '#7a5a3c', OUT, .006); B.poly([[-.97, .35], [-.56, .35], [-.59, .24], [-.94, .24]], '#6a4c30', OUT, .005); },
  hand: ['#3a3028'], glove: { col: '#4a3c30', cuff: '#33291f', flare: .3 }, boot: { col: '#3a2c22', sole: '#16100c', lace: null },
  EX: { calm: { open: .4, lidTilt: .3, browA: 1, browTilt: .3, smile: -.05, mw: .08 }, smug: { open: .35, lidTilt: .3, browA: 1, browAsym: .8, smile: .6, mouthX: .8, mw: .11 } },
};
export const COOK = {
  name: 'cook', base: '#e2d3b3', hairCol: GREYF.col, brow: GREYF.d, browMin: 1,
  G: { TL: .74, BW: .2, th: .32, sh: .32, ua: .33, fa: .32, shW: .2, shDrop: .22, hipW: .1, foot: .09, handL: .14, handW: .1, cuffL: .06, bootK: 1.05 }, bodyW: 1.6, top: .72, flare: 1.04, wp: egg(.4, .68),
  hat: mkHat({ e0: .62, h: .5, r0: .84, r1: .98, dome: .3, col: '#f6f2e6', colD: '#cfc9d6', colL: '#ffffff', tilt: .06, k: .2 }, toqueD),
  hair: sideHair(GREYF.col, GREYF.l, { y1: .6, k: .2 }),
  face(c) { cheeks(c, .4); },
  costume(B) { B.band(0, 1, '#e2d3b3'); B.panel(-1.05, 1.05, .02, .5, '#f7f4ec', 22); for (const sg of [-1, 1]) B.vline(sg * 1.05, .02, .5, .007, OUT);
    B.poly([[-.38, .48], [.38, .48], [.34, .84], [-.34, .84]], '#f7f4ec', OUT, .006); for (const sg of [-1, 1]) B.poly([[sg * .26, .83], [sg * .36, .83], [sg * .44, 1], [sg * .34, 1]], '#f7f4ec', OUT, .005);
    B.hline(.48, .006, 'rgba(90,80,100,.45)'); B.poly([[-.15, .18], [.15, .18], [.15, .32], [-.15, .32]], null, 'rgba(90,80,100,.45)', .006);
    for (let i = 0; i < 6; i++) B.spot((hash(i * 7.7) - .5) * 1.4, .1 + .6 * hash(i * 3.3), c => { c.beginPath(); c.ellipse(0, 0, .04 + .03 * hash(i), .025, hash(i) * 3, 0, TAU); c.fillStyle = 'rgba(172,128,74,.28)'; c.fill(); });
    standCollar(B, '#e2d3b3', null, .92); },
  hand: ['#f6f3ec'], glove: { col: '#efe9dc', cuff: '#ddd5c4', flare: .2 }, boot: { col: '#2a2228', sole: '#0e0d12', lace: null },
  EX: { calm: { open: .45, browA: 1, smile: .45, mouthX: .5, mw: .14 } },
};

// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
// OLD ARMY (1600s): farmer, soldiers, drummer, officer, general, king
// ══════════════════════════════════════════════════════════════════════════════════════════════════════════════════
export const FARMER = {
  name: 'farmer', base: JERK, hairCol: GING, brow: GINGD, browMin: 1, mouthY: -.56,
  G: { ...G_SLIM, TL: .6 }, bodyW: 1.24, top: .86, flare: 1.0,
  hat: mkHat({ e0: .6, h: .44, r0: .8, r1: .72, dome: .45, brim: 1.55, col: HFELT, colD: HFELTD, colL: HFELTL, band: '#2b1e17', bandH: .14, brimLine: 'rgba(30,18,12,.4)', tilt: .06, k: .22 }, feltD),
  hair: sideHair(GING, GINGL, { y1: .55, k: .22 }), hairTop: beard('short', GING, GINGD),
  face(c, E) { tache('handle', GING, GINGD)(c, E); },
  costume(B) {
    const c = B.c; B.band(0, .2, '#5e412d'); B.band(.18, .24, OSHIRT); B.band(.22, 1, JERK); quilt(B, .24, .96, .23, .008, JERKD, 1.2);
    B.poly([[-.24, 1], [.24, 1], [0, .66]], OSHIRT, OUT, .008); for (const v of [.78, .86]) { B.curve([[-.05, v], [.05, v + .05]], .006, '#6b4526'); B.curve([[.05, v], [-.05, v + .05]], .006, '#6b4526'); }
    B.vline(0, .25, .66, .01, JERKD); c.setLineDash([.012, .01]); B.hline(.25, .005, '#3d5426'); c.setLineDash([]);
    belt(B, .44, .51, '#7b4f2c', '#e3b23c', '#7b4f2c');
  },
  hand: ['#6b4a30'], glove: { col: '#8a6040', cuff: '#6b4a30', flare: .25 }, boot: { col: '#dcad5d', sole: '#a87732', lace: null },
  EX: { calm: { open: .42, lidTilt: .1, browA: 1, browAsym: .6, smile: .4, mouthX: .7, mw: .13 }, smug: { open: .35, browA: 1, browAsym: .9, smile: .8, mouthX: .9, mw: .15 } },
};
const soldierHat = (o = {}) => mkHat({ e0: .58, h: .4, r0: .78, r1: .72, dome: .4, brim: 1.52, col: SHAT, colD: SHATD, colL: SHATL, band: o.band || SHATD, bandH: .12, brimLine: 'rgba(40,46,56,.4)', tilt: o.tilt ?? .04, k: .22 }, feltD, { feather: o.feather });
function armyCoat(o = {}) { return B => {
  const c = B.c, col = o.col || SCOAT;
  B.band(0, 1, col); B.poly([[-.09, 0], [.09, 0], [0, .24]], SRED, OUT, .006); B.vline(0, .24, .9, .01, SCOATD);
  for (const v of [.48, .6, .72, .84]) button(B, .05, v, .016, '#d9dde2', '#7d848d');
  if (o.lace) for (const v of [.52, .62, .72, .82]) for (const sg of [-1, 1]) { B.poly([[sg * .1, v], [sg * .38, v], [sg * .38, v + .035], [sg * .1, v + .035]], SBELT, OUT, .004); B.hline(v + .017, .008, SRED, sg * .12, sg * .36); }
  if (o.drum) strap(B, SBELT, 1, .05, .24);
  else crossBelts(B, SBELT, o.straps || [-1, 1], .12, .38);
  belt(B, .34, .41, o.belt || '#6b4a2e', '#cfd4da', o.belt || '#6b4a2e');
  if (o.gorget) B.spot(0, .93, c => { c.beginPath(); c.moveTo(-.1, .03); c.quadraticCurveTo(0, -.09, .1, .03); c.quadraticCurveTo(0, -.03, -.1, .03); c.closePath(); c.fillStyle = GOLD; c.fill(); c.lineWidth = .006; c.strokeStyle = OUT; c.stroke(); });
}; }
function pikeman(v = {}) { const H = v.hair || { col: '#5a3d26', l: '#8d6a47' };
  return { name: 'pikeman', base: SCOAT, hairCol: H.col, brow: H.col, browMin: 1, mouthY: v.tache ? -.6 : -.54,
    G: { ...G_MID, th: G_MID.th + (v.leg || 0), sh: G_MID.sh + (v.leg || 0) }, bodyW: 1.24 * (v.bw || 1), top: .86, flare: 1.04,
    hat: soldierHat({ tilt: v.tilt }), hair: sideHair(H.col, H.l, { y1: .45, k: .2 }), face: faceExtras(v), hairTop: v.beard ? beard(v.beard, H.col, H.l) : undefined,
    costume: armyCoat(), hand: ['#3a2e28'], glove: { col: '#4a3a30', cuff: SRED, flare: .45 }, boot: { col: '#2a2420', sole: '#0f0c0a', lace: null },
    EX: { calm: { open: v.open ?? .6, lidTilt: v.lidTilt ?? 0, browA: 1, browTilt: v.browTilt ?? 0, smile: v.smile ?? 0, mw: .12 } } }; }
export const PIKEMAN = pikeman();
export const DRUMMER = { ...pikeman({ open: .3, smile: .8 }), name: 'drummer', costume: armyCoat({ lace: 1, drum: 1 }), EX: { calm: { squint: .9, browA: 1, browY: .06, smile: .9, mopen: .4, mw: .17 } } };
export const ARMY_OFFICER = { ...pikeman({ tache: 'full', tacheCol: '#33200f', open: .55, lidTilt: .2, browTilt: .5 }), name: 'army_officer', G: { ...G_TALL },
  hat: soldierHat({ band: '#e3b23c', feather: '#f6f3ea', tilt: .1 }), costume: armyCoat({ straps: [-1], belt: SBELT, gorget: 1 }),
  EX: { calm: { open: .6, lidTilt: .3, browA: 1, browTilt: .5, smile: -.3, mw: .13 }, yell: { open: .7, lidTilt: .6, browA: 1, browTilt: .8, smile: -.2, mopen: 1, teeth: 1, tongue: 1, mw: .27 } } };
function royalCoat(col, sash) { return B => {
  B.band(0, 1, col); B.band(.03, .08, GOLD); B.hline(.03, .006, OUT); B.hline(.08, .006, OUT); B.vline(0, .08, .86, .01, 'rgba(0,0,0,.4)');
  for (const v of [.56, .65, .74, .83]) { B.hline(v, .016, OUT, -.32, .32); B.hline(v, .01, GOLD, -.3, .3); for (const s of [-1, 1]) button(B, s * .32, v, .012, GOLD, GOLDD); }
  B.band(.36, .45, sash); B.hline(.36, .006, OUT); B.hline(.45, .006, OUT); B.poly([[.45, .4], [.58, .4], [.62, .2], [.5, .22]], sash, OUT, .006);
  B.poly([[-.12, 1], [.12, 1], [.08, .8], [0, .86], [-.08, .8]], '#f6f3ea', OUT, .007); for (const v of [.9, .84]) B.hline(v, .005, 'rgba(150,140,170,.7)', -.09, .09);   // lace jabot
}; }
export const ARMY_GENERAL = {
  name: 'army_general', base: '#2f52a8', hairCol: WIG, brow: '#2a1c14', browMin: 1, mouthY: -.54,
  G: { ...G_SHORTWIDE, th: .32, sh: .32 }, bodyW: 1.36, top: .82, flare: 1.05,
  hat: mkHat({ e0: .66, h: .36, r0: .82, r1: .76, dome: .4, brim: 1.5, col: '#222024', colD: '#0b0b0e', colL: '#3c3c46', band: '#e3b23c', bandH: .12, tilt: .1, k: .22 }, feltD, { feather: '#f8f5ee' }),
  hairBack: wigBack, hairTop: wigFront,
  face(c, E) { tache('thin', OUT)(c, E); },
  costume: royalCoat('#2f52a8', SRED),
  hand: ['#2a2420'], glove: { col: '#3a2c22', cuff: '#e3b23c', flare: .5 }, boot: { col: '#1d1a1c', sole: '#0b0a0c', lace: null },
  EX: { calm: { open: .5, browA: 1, browAsym: .5, browTilt: .1, smile: .35, mouthX: .6, mw: .13 } },
};
export const KING = {
  ...ARMY_GENERAL, name: 'king', base: '#a8242c',
  hat: mkHat({ e0: .62, h: .34, r0: .8, r1: .9, col: '#ecc040', colD: '#a87718', colL: '#fbe48a', tilt: -.04, k: .2 }, crownD),
  costume: royalCoat('#a8242c', '#2f52a8'),
  EX: { calm: { open: .45, browA: 1, browAsym: .4, smile: .5, mouthX: .6, mw: .14 }, proud: { open: .4, browA: 1, browY: .08, browTilt: -.2, smile: .9, mw: .18 } },
};

// ═══ cast, groups, variants ════════════════════════════════════════════════════════════════════════════════════════
export const CAST_MILITARY = {
  tanker: TANKER, officer: OFFICER, officer_war: OFFICER_WAR, tank_crew: TANK_CREW, mechanic_old: MECHANIC_OLD,
  craftsman: CRAFTSMAN, airman: AIRMAN, airman_fly: AIRMAN_FLY, officer_navy: OFFICER_NAVY, admiral_uk: ADMIRAL_UK, admiral_de: ADMIRAL_DE,
  sniper_white: SNIPER_WHITE, officer_fi: OFFICER_FI, soldier_fi: SOLDIER_FI, soldier_su: SOLDIER_SU, soldier_su_winter: SOLDIER_SU_WINTER, officer_su: OFFICER_SU, hunter_su: HUNTER_SU,
  guard_young: GUARD_YOUNG, guard_30: GUARD_30, guard_45: GUARD_45, guard_old: GUARD_OLD, guard_veteran: GUARD_VETERAN, general: GENERAL, general_night: GENERAL_NIGHT, commander: COMMANDER,
  recruit: RECRUIT, soldier_stout: SOLDIER_STOUT, soldier_tache: SOLDIER_TACHE, spy: SPY, cook: COOK,
  farmer: FARMER, pikeman: PIKEMAN, drummer: DRUMMER, army_officer: ARMY_OFFICER, army_general: ARMY_GENERAL, king: KING,
};
export const GROUPS = {
  tank: ['tanker', 'officer', 'officer_war', 'tank_crew', 'mechanic_old'],
  sea: ['craftsman', 'airman', 'airman_fly', 'officer_navy', 'admiral_uk', 'admiral_de'],
  winter: ['sniper_white', 'officer_fi', 'soldier_fi', 'soldier_su', 'soldier_su_winter', 'officer_su', 'hunter_su'],
  fortress: ['guard_young', 'guard_30', 'guard_45', 'guard_old', 'guard_veteran', 'general', 'general_night', 'commander', 'recruit', 'soldier_stout', 'soldier_tache', 'spy', 'cook'],
  oldarmy: ['farmer', 'pikeman', 'drummer', 'army_officer', 'army_general', 'king'],
};
export const RANKS = { tank_crew: tankCrew, soldier_fi: soldierFi, soldier_su: soldierSu, fortress_soldier: fortressSoldier, pikeman };
// variant records: i = 0 is the base look; hair from the palette, a moustache every few, a beard, cheeks, freckles, eye opening, body width, leg length
const TACHES = [null, 'full', null, 'walrus', 'curl', null, 'handle', null, 'droop', null];   // no short square moustache (it reads as a hate-figure reference on a uniform)
export function variant(i, salt = 0) {
  if (!i) return {}; const h = n => hash(i * 17.3 + n + salt * .731);
  return { hair: HAIRS[Math.floor(h(1) * HAIRS.length)], tache: TACHES[(i + salt) % TACHES.length], beard: i % 7 === 5 ? 'short' : null, cheeks: i % 5 === 2, freckles: i % 6 === 3, stubble: i % 8 === 4,
    open: .5 + .3 * h(2), smile: -.15 + .35 * h(3), browTilt: (h(4) - .5) * .5, bw: .92 + .18 * h(5), leg: (h(6) - .5) * .04, tilt: (h(7) - .5) * .12 };
}
const VCACHE = new Map();
export function vary(key, i = 0) {
  const k = key + ':' + i; if (VCACHE.has(k)) return VCACHE.get(k);
  const f = RANKS[key] || RANKS[{ recruit: 'fortress_soldier', soldier_stout: 'fortress_soldier', soldier_tache: 'fortress_soldier', drummer: 'pikeman' }[key]];
  const salt = [...key].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 7;
  let d; if (!f) d = CAST_MILITARY[key]; else if (key === 'drummer') d = { ...pikeman(variant(i, salt)), name: 'drummer_' + i, costume: DRUMMER.costume, EX: DRUMMER.EX }; else d = { ...(i ? f(variant(i, salt)) : CAST_MILITARY[key] || f()), name: key + (i ? '_' + i : '') };
  VCACHE.set(k, d); return d;
}
export default CAST_MILITARY;
