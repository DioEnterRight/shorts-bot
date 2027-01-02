// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// cast/costumes.js: costumes, headwear, hair and faces for the character rig, with twelve ready characters collected in CAST (also the default export).
// Look: white head with a thick outline and frontal face, headwear on top and tilted, flat hair at the sides, bell / barrel body with the costume painted on a cylinder, thin black limbs.
// Exports: HERO, OLD, FIREMAN, ENGINEER, SHOWMAN, TYCOON, STOKER, MAYOR, AVIATOR, NURSE, CAPTAIN, GUARD (character defs), CAST = { hero, old, fireman, engineer, showman, tycoon,
//   stoker, mayor, aviator, nurse, captain, guard }, egg(m, top) (body-width profile factory), exOf(def, name, EX) (expression lookup).
// Usage: hand a def to the rig; it reads def.G, def.hat, def.hair / hairBack / hairTop / face / costume / extra, def.mitten / glove / boot and def.EX. Copy a def and edit it to make a new character.
//
// Example characters:
//   hero     = the builder: dark red knitted cap with cream stripes in a SPIRAL, ribbed cuff, cream pompom; dark brown hair at the ears and ONE springy corkscrew curl under the cap;
//              calm smirk with half-closed lids; red-black buffalo-check jacket, cream fur collar, wooden toggles, two big flap pockets, leather belt with brass buckle, brass compass;
//              red knitted mittens, brown lace-up boots; slim and tall.
//   old      = old engine driver: tall puffy striped (hickory) cap with a short black bill, pushed back and tilted, round brass goggles on a strap; big white sideburns, bushy white eyebrows;
//              striped overalls with a bib on a round body, pocket, brass suspender buttons, patches, red polka-dot neckerchief, watch chain; brown leather gloves with cuffs, black boots;
//              short, slightly bowed legs.
//   fireman  = stoker: friendly giant with a big egg-shaped body, small dark-blue knitted cap on top, black curls at the ears, two soot smears on the cheeks,
//              leather apron over a cream shirt, dark gloves, black boots; tall and wide.
//   engineer = no hat, hair combed back, teal work coat with lapels, cream collar, brick-red tie, chocolate bar in the breast pocket; white mittens, brown shoes (office, lab and city template).
//   showman  = fairground showman: flat straw boater with a navy and red band, ginger hair and freckles, red and cream striped jacket, navy bow tie, ticket and carnation; white gloves; slim.
//   tycoon   = rich rival: tall grey top hat with a gold band, big black waxed moustache, burgundy tailcoat, gold waistcoat with a double watch chain; white gloves; short and wide.
//   stoker   = young stoker: no hat, spiky straw-blond hair, soot on the cheeks, navy-striped sailor shirt, denim bib overalls with brass buttons and a patch; dark gloves.
//   mayor    = town mayor: bald and shiny, grey tufts at the ears and a grey fringe at the back, walrus moustache, black robe with an ermine collar, gold chain with a medal, red sash.
//   aviator  = pilot: leather flying cap with fleece trim, brass goggles and ear flaps (extra; S.flaps swings them), teal bomber jacket, shearling collar, mustard scarf with two tails.
//   nurse    = nurse: rounded white cap with a red cross, dark brown hair in a low bun, light blue dress, white apron with a red cross, fob watch; pale blue gloves, white shoes; bell skirt.
//   captain  = ship captain: white peaked cap with a black visor, gold cord and anchor badge, full grey beard and moustache, navy double-breasted coat, gold buttons and epaulettes; barrel body.
//   guard    = soldier on guard: very tall black shako with a gold star plate, red plume and chin strap, red tunic, white cross belts, navy trousers; white gloves; tall and thin, deadpan.
// Costume: B comes from the rig body drawing (phi = azimuth around the body, 0 = front, + = the character's left = right in the image; v = 0 hem ... 1 neck; the head covers v > .86). Head: Hd.frame (unit R, y toward the crown).
// Headwear: drawHat draws the shape (cylinder + dome); deco adds the pattern, cuff, strap, bill, goggles, pompom and curl. The pattern rotates with the head (alpha = atan2(Hd.fx, Hd.fz));
// front decorations slide like a face sticker (offset .2-.55 R depending on Hd.fx) and vanish when seen from behind (Hd.back).
// def keys the rig reads: mitten { col, cuff, knit } · glove { col, cuff, flare } · boot { col, sole, lace } · G (limb lengths incl. handL, handW, cuffL, shRise, bootK, ankle)
//   · faceY, mouthY, eyeY, browMin, brow (face; the hero's face sits lower, under the cuff) · hairBack / hair / hairTop / face / costume / hat.deco · hat.brim / brimCol / brimLine / band / band2 / bandH (flat brim and ribbon, drawn by the rig)
//   · extra(Hd, S) (drawn after the headwear: ear flaps) · capShade (shadow under hair when there is no hat).
// def keys used only by this module and the motion code (the rig ignores them): EX = per-character expressions layered over the rig EX → R.expr(exOf(def, 'calm', R.EX))
//   · bow = bowed legs 0-1 (knees out: leg pole to the side) · hat.cuff = [y0, y1] hero cuff in R units (reaches below hat.e0)
//   · wp = body profile 'egg' (suggested for the rig: wp = def.wp || wpOf(def); without it the body is a bell from top / flare).
// hand: [colour] only replaces the palm in a simple rig; the full rig draws a mitten / glove from def.mitten / def.glove.
const OUT = '#1d1722', TAU = Math.PI * 2, HP = Math.PI / 2;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), lerp = (a, b, u) => a + (b - a) * u;
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const wrap = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
const LWH = Hd => 2.2 * Hd.wOut / Hd.R;                                    // outline thickness in head units (half of it is covered by the fill)
const yawOf = Hd => Math.atan2(Hd.fx, Hd.fz);                              // head rotation relative to the camera: 0 front, ±π/2 side, π back
const lightH = Hd => [Hd.l2[0] * Hd.ux[0] + Hd.l2[1] * Hd.ux[1], Hd.l2[0] * Hd.uy[0] + Hd.l2[1] * Hd.uy[1]];
const poly = (c, pts) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); };
// character expressions: exOf(def, 'calm', R.EX) -> object for R.expr (rig EX plus the character's overrides)
export const exOf = (def, name, EX = {}) => typeof name === 'string' ? { ...(EX[name] || {}), ...((def.EX || {})[name] || {}) } : name || {};

// body profile 'egg / barrel' for the rig: v = 0 hem ... 1 neck -> width as a multiple of W; widest at height m, rounded bottom (quarter ellipse) below it, width `top` above
export const egg = (m = .42, top = .62) => v => { v = clamp(v); if (v < m) { const q = 1 - v / m; return Math.sqrt(Math.max(0, 1 - q * q)); }
  const q = (v - m) / (1 - m); return lerp(1, top, q * q * (3 - 2 * q)) * Math.pow(Math.min(1, (1 - v) / .07), .5); };
// fuzzy outline: ellipse with n tufts (lengths from hash), in the current canvas coordinate system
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
// shared outline of several shapes: all outlines first, then all fills (merges into one fuzzy shape)
function merged(c, paths, fill, lw) { c.lineJoin = 'round'; for (const p of paths) { p(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke(); } for (const p of paths) { p(); c.fillStyle = fill; c.fill(); } }

// ── headwear frame for deco: point P(x, y) in R units (x along the brim's major axis mj, y along the hat axis from the head centre), surface S(u, phi), crown, bands, ribs, shade ──
function hatFrame(A, o0, c) {
  const { C, mj, R, ang, k, e1, Hd } = A, kk = (Hd.el >= -.05 ? 1 : -1) * k;    // seen from above: the front edge of the circle is lower
  const dE = e1 - (o0.e0 + o0.h), o = dE ? { ...o0, e0: o0.e0 + dE } : o0;      // the rig's S.hatUp moves the hat: drawHat gets a copy with a different e0, deco detects it through e1
  const P = (x, y) => { const q = C(y); return [q[0] + mj[0] * R * x, q[1] + mj[1] * R * x]; };
  const rAt = y => lerp(o.r0, o.r1, clamp((y - o.e0) / o.h));
  const S = (u, ph, ys = o.e0, U1 = .5) => { let r, y; if (u <= U1) { y = lerp(ys, e1, u / U1); r = rAt(y); } else { const b = (u - U1) / (1 - U1) * HP; r = o.r1 * Math.cos(b); y = e1 + o.r1 * o.dome * Math.sin(b); } return P(r * Math.sin(ph), y - kk * r * Math.cos(ph)); };
  const ell = (e, rad, q) => { const [x, y] = C(e); c.moveTo(x + mj[0] * rad * R, y + mj[1] * rad * R); c.ellipse(x, y, rad * R, rad * R * q, ang, 0, TAU); };
  const quad = (ea, ra, eb, rb) => { const a = C(ea), b = C(eb); c.moveTo(a[0] - mj[0] * ra * R, a[1] - mj[1] * ra * R); c.lineTo(a[0] + mj[0] * ra * R, a[1] + mj[1] * ra * R); c.lineTo(b[0] + mj[0] * rb * R, b[1] + mj[1] * rb * R); c.lineTo(b[0] - mj[0] * rb * R, b[1] - mj[1] * rb * R); c.closePath(); };
  const crown = () => { c.beginPath(); ell(o.e0, o.r0, k); quad(o.e0, o.r0, e1, o.r1); ell(e1, o.r1, Math.max(k, o.dome || 0)); };
  // band around the hat between heights y0, y1 (front arc at the bottom and top), radius × s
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
  return { P, S, rAt, crown, ring, arc, ribs, shade, kk, al, fx, kx: 1 - .3 * Math.abs(fx), lw: Hd.wOut * 2.2, vis: clamp(1 - Hd.back * 1.6), R, C, mj, ang, e1, Hd, o, dE };
}

// ═══ HERO ═════════════════════════════════════════════════════════════════════════════════════════════════════════
const KN = '#a8222c', KND = '#6c111b', KNL = '#d1464f', CRM = '#efdfb4', CRMD = '#c9b183', HAIR = '#4a2a19', HAIRL = '#8a5a38';
const CHK = '#b9232d', CHKD = 'rgba(16,4,8,.5)', WOOD = '#c99556', WOODD = '#6b4220', BELT = '#4a2d1b', BRASS = '#d9a540', BRASSD = '#7a5418';

function toqueDeco(c, A) {
  const F = hatFrame(A, HERO.hat, c), { R, e1, o } = F, y0 = o.cuff[0] + F.dE, y1 = o.cuff[1] + F.dE, lw1 = A.Hd.wOut * 1.15;
  // cream stripes in a spiral: stripe j is a helix phi = phi0 + alpha + KS·u; only the front half is drawn (|phi| < π/2), the narrowing at the edge comes for free
  const NS = 5, PD = TAU / NS, WD = PD * .46, KS = 2.2, N = 30, ys = y1 - .12;
  c.save(); F.crown(); c.clip(); c.fillStyle = CRM;
  for (let j = 0; j < NS; j++) {
    let Lp = [], Rp = []; const flush = () => { if (Lp.length > 1) { poly(c, Lp.concat(Rp.reverse())); c.closePath(); c.fill(); } Lp = []; Rp = []; };
    for (let i = 0; i <= N; i++) { const u = i / N, a = wrap(j * PD + F.al + KS * u), lo = Math.max(a, -HP), hi = Math.min(a + WD, HP);
      if (lo < hi) { Lp.push(F.S(u, lo, ys)); Rp.push(F.S(u, hi, ys)); } else flush(); }
    flush();
  }
  F.crown(); c.fillStyle = F.shade(e1 - .05); c.fill();
  const [hx, hy] = F.P(F.sd * .42, e1 + .08); c.beginPath(); c.ellipse(hx, hy, R * .07, R * .24, F.ang + .25 * F.sd, 0, TAU); c.fillStyle = 'rgba(255,250,240,.22)'; c.fill();   // highlight
  c.restore();
  // ribbed cuff: folded, reaches lower than the rig crown (the cap covers the top of the head down to the brows)
  const band = () => F.ring(y0, y1, 1.04, 1.02);
  band(); c.fillStyle = KN; c.fill();
  c.save(); band(); c.clip(); F.ribs(y0, y1, 1.04, 1.02, 44, .05, 'rgba(98,12,22,.75)'); F.ribs(y0, y1, 1.04, 1.02, 44, .022, 'rgba(232,96,104,.45)', .5);
  band(); c.fillStyle = F.shade((y0 + y1) / 2, 1.2, .4); c.fill(); F.arc(y1 - .04, 1.02); c.lineWidth = R * .05; c.strokeStyle = 'rgba(255,190,190,.25)'; c.stroke(); c.restore();
  band(); c.lineWidth = lw1; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  // pompom on top
  const [px, py] = F.P(0, e1 + o.r1 * o.dome + .04), pr = .27 * R, pom = () => furPath(c, px, py, pr, pr, .3, 12, .2, 5, .5);
  merged(c, [pom], CRM, F.lw);
  c.save(); pom(); c.clip(); const l2 = A.Hd.l2, g = c.createRadialGradient(px + l2[0] * pr * .45, py + l2[1] * pr * .45, pr * .2, px, py, pr * 1.3); g.addColorStop(0, 'rgba(255,252,240,.35)'); g.addColorStop(.6, 'rgba(160,130,90,0)'); g.addColorStop(1, 'rgba(120,90,70,.5)'); c.fillStyle = g; c.fillRect(px - pr * 1.5, py - pr * 1.5, pr * 3, pr * 3);
  c.strokeStyle = 'rgba(150,118,70,.75)'; c.lineWidth = R * .025; for (const [dx, dy, a] of [[-.35, .1, .5], [.2, .35, 2.3], [.3, -.25, 4], [-.1, -.4, 3.4], [-.45, -.15, 1.1]]) { c.beginPath(); c.arc(px + dx * pr, py + dy * pr, pr * .2, a, a + 1.6); c.stroke(); }
  c.restore();
  // one springy corkscrew curl from under the front of the cuff (moves with the face, absent from behind)
  if (F.vis > .02) {
    const xc = .34 * F.kx + .22 * F.fx, rc = F.rAt(y0) * 1.04, yr = y0 - F.kk * rc * Math.sqrt(Math.max(0, 1 - (xc / rc) ** 2)) + .02, K = F.kx;
    const pts = [[xc - .11 * K, yr + .02]]; for (let i = 0; i <= 46; i++) { const t = i / 46, th = -HP - .6 + t * TAU * 1.3, r = .155 * (1 - .6 * t); pts.push([xc + r * Math.cos(th) * K, yr + .05 + r * Math.sin(th)]); }
    const path = () => poly(c, pts.map(p => F.P(p[0], p[1])));
    c.save(); c.globalAlpha *= F.vis; c.lineCap = 'round'; c.lineJoin = 'round';
    path(); c.lineWidth = R * .13; c.strokeStyle = OUT; c.stroke(); path(); c.lineWidth = R * .08; c.strokeStyle = HAIR; c.stroke();
    poly(c, pts.slice(6, 26).map(p => F.P(p[0] - .015, p[1] + .015))); c.lineWidth = R * .024; c.strokeStyle = HAIRL; c.stroke();
    c.restore();
  }
}

function heroCostume(B) {
  const c = B.c, d = Math.PI / 8, dv = .094;
  // buffalo check: dark columns around the cylinder × dark rows (intersection almost black)
  B.band(0, 1, CHK);
  for (let j = 0; j < 8; j++) { const p = j * 2 * d + .12; B.panel(p - d / 2, p + d / 2, 0, 1, CHKD, 6); }
  for (let v = .03; v < 1; v += 2 * dv) B.band(v, v + dv, CHKD);
  B.vline(0, 0, .75, .009, 'rgba(24,6,10,.8)');                                                                       // front edge of the jacket
  B.vline(Math.PI, .02, .8, .007, 'rgba(24,6,10,.45)');                                                                   // back seam
  // leather belt with a brass buckle
  B.band(.335, .41, BELT); B.hline(.34, .006, 'rgba(14,6,4,.8)'); B.hline(.405, .006, 'rgba(14,6,4,.8)'); B.hline(.395, .004, 'rgba(255,214,170,.25)');
  B.spot(0, .372, c => { c.fillStyle = BRASS; c.fillRect(0, -.026, .06, .052); c.lineWidth = .006; c.strokeStyle = BRASSD; c.strokeRect(0, -.026, .06, .052); c.fillStyle = BELT; c.fillRect(-.017, -.014, .034, .028); c.fillStyle = BRASS; c.fillRect(-.003, -.016, .006, .03); c.fillStyle = 'rgba(255,255,230,.6)'; c.fillRect(-.026, .012, .02, .008); });
  for (const ph of [.75, 1.1]) B.spot(ph, .372, c => { c.beginPath(); c.arc(0, 0, .006, 0, TAU); c.fillStyle = '#1e120a'; c.fill(); });
  // two big pockets with flap and stitching
  for (const sg of [-1, 1]) {
    const a = sg * .2, b = sg * .86, body = [[a, .05], [b, .05], [b, .27], [a, .27]];
    B.poly(body, null, 'rgba(20,6,10,.85)', .007);
    c.setLineDash([.011, .008]); B.poly([[a + sg * .05, .08], [b - sg * .05, .08], [b - sg * .05, .25], [a + sg * .05, .25]], null, 'rgba(255,220,180,.6)', .0035); c.setLineDash([]);
    B.poly([[a - sg * .02, .23], [b + sg * .02, .23], [b + sg * .02, .3], [a - sg * .02, .3]], '#951a23', OUT, .006);
    c.setLineDash([.011, .008]); B.curve([[a + sg * .03, .245], [(a + b) / 2, .242], [b - sg * .03, .245]], .0035, 'rgba(255,220,180,.6)'); c.setLineDash([]);
    B.spot((a + b) / 2, .255, c => { c.beginPath(); c.arc(0, 0, .011, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = .004; c.strokeStyle = BRASSD; c.stroke(); });
  }
  // brass compass on the side below the belt (right in the image)
  B.curve([[.66, .34], [.66, .31]], .006, BRASSD);
  B.spot(.66, .28, c => { c.beginPath(); c.arc(0, 0, .036, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = .007; c.strokeStyle = BRASSD; c.stroke(); c.beginPath(); c.arc(0, 0, .026, 0, TAU); c.fillStyle = '#f5edd6'; c.fill(); c.lineWidth = .003; c.stroke();
    c.beginPath(); c.moveTo(0, .022); c.lineTo(.006, 0); c.lineTo(0, -.022); c.lineTo(-.006, 0); c.closePath(); c.fillStyle = '#c8323a'; c.fill(); c.beginPath(); c.arc(0, 0, .004, 0, TAU); c.fillStyle = OUT; c.fill();
    c.beginPath(); c.arc(0, .042, .008, 0, TAU); c.lineWidth = .004; c.strokeStyle = BRASSD; c.stroke(); c.beginPath(); c.arc(-.012, .012, .008, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); });
  // wooden toggles with cord
  for (const v of [.46, .535, .61]) B.spot(.0, v, c => { c.beginPath(); c.ellipse(.022, 0, .03, .011, 0, 0, TAU); c.lineWidth = .006; c.strokeStyle = '#2a170c'; c.stroke();
    c.beginPath(); c.ellipse(-.008, 0, .042, .013, 0, 0, TAU); c.fillStyle = WOOD; c.fill(); c.lineWidth = .006; c.strokeStyle = WOODD; c.stroke(); c.fillStyle = 'rgba(255,240,200,.55)'; c.fillRect(-.036, .002, .05, .004); });
  // cream fur shawl collar: V points above the top toggle, fuzzy lower edge (ring outlines first, then fills), dark shirt in the neckline
  B.poly([[-.08, 1], [.08, 1], [.06, .9], [0, .74], [-.06, .9]], '#2b2228', null);
  const EDGE = [[.035, .7], [.2, .69], [.5, .755], [1.0, .8], [1.45, .82]], edge = [];
  for (const sg of [-1, 1]) { B.poly([[sg * .055, .95], ...EDGE.map(([p, v]) => [sg * p, v]), [sg * 1.45, .95]], CRM, null);
    for (let i = 0; i < EDGE.length - 1; i++) { const [p0, v0] = EDGE[i], [p1, v1] = EDGE[i + 1], n = Math.max(2, Math.round((p1 - p0) / .085)); for (let j = 0; j < n; j++) edge.push([sg * lerp(p0, p1, j / n), lerp(v0, v1, j / n)]); } }
  B.band(.82, 1, CRM); for (let i = 0; i < 16; i++) edge.push([1.5 + i / 15 * (TAU - 3), .82]);
  for (const [ph, v] of edge) B.spot(ph, v + .035, c => { c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.fillStyle = 'rgba(176,150,104,.45)'; c.fill(); });     // shadow under the fur
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.lineWidth = .017; c.strokeStyle = OUT; c.stroke(); });
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.fillStyle = '#ead8aa'; c.fill(); c.beginPath(); c.arc(-.008, .01, .013, 0, TAU); c.fillStyle = 'rgba(255,250,232,.7)'; c.fill(); });
  B.curve([[-.055, .95], [-.035, .7]], .007, OUT); B.curve([[.055, .95], [.035, .7]], .007, OUT);
  for (let i = 0; i < 18; i++) { const ph = (i / 18 - .5) * 2.7, a = Math.abs(ph), v = (a < .2 ? .74 : a < .5 ? lerp(.73, .79, (a - .2) / .3) : lerp(.79, .83, (a - .5) / .85)) + .02 + .04 * hash(i * 3.1);
    B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .011, .4, 3.4); c.lineWidth = .005; c.strokeStyle = CRMD; c.stroke(); }); }
}

export const HERO = {
  name: 'hero', base: CHK, hairCol: null, brow: '#3a2216', browMin: 1, faceY: -.3, mouthY: -.44,
  G: { TL: .6, BW: .19, th: .345, sh: .345, ua: .31, fa: .3, shW: .13, shDrop: .13, hipW: .07, foot: .085, handL: .13, handW: .088, cuffL: .045, shRise: .06 }, bodyW: 1.28, top: .87, flare: 1.0,
  hat: { e0: .47, h: .3, r0: .98, r1: .93, dome: .55, cuff: [.3, .72], col: KN, colD: KND, colL: KNL, tilt: .1, k: .17, deco: toqueDeco },
  hair(Hd) {
    Hd.side(-1, -.34, .34, .22, HAIR); Hd.side(1, -.24, .34, .11, HAIR);
    if (Hd.back > .02) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, .7); c.lineTo(1.2, .7); for (let i = 0; i <= 12; i++) { const x = 1.2 - 2.4 * i / 12; c.lineTo(x, -.3 - .06 * Math.abs(Math.sin(i * 1.3))); } c.closePath(); c.fillStyle = HAIR; c.fill(); c.globalAlpha = 1; });
  },
  costume: heroCostume,
  hand: [KN], mitten: { col: KN, cuff: '#7e1720', knit: '#cf4650' }, boot: { col: '#7a4a2a', sole: '#2e1c12', lace: '#e8d2a8' },
  EX: {
    calm: { open: .5, browA: 1, smile: .5, mw: .15, mouthX: .55 },                     // calm smirk with half-closed lids
    deadpan: { open: .42, browA: 1, smile: 0, mw: .11 },
    smug: { open: .36, browA: 1, browAsym: .9, smile: .85, mouthX: .9, mw: .16 },
    proud: { open: .46, browA: 1, browY: .05, browTilt: -.15, smile: .95, mw: .2, mouthX: .35 },
  },
};

// ═══ OLD ═════════════════════════════════════════════════════════════════════════════════════════════════════════
const HK = '#5c7292', HKD = '#3c4c66', HKL = '#8ea3c0', PIN = 'rgba(238,243,248,.9)', WHT = '#f8f6f1', STRAP = '#6a4628', RED2 = '#c8283a', GOLD = '#e0b04a';

function capDeco(c, A) {
  const F = hatFrame(A, OLD.hat, c), { R, e1, o } = F;
  c.save(); F.crown(); c.clip();
  for (let j = 0; j < 40; j++) { const a = wrap(j / 40 * TAU + F.al), ca = Math.cos(a); if (ca < .04) continue;                                      // vertical hickory stripes
    poly(c, Array.from({ length: 15 }, (_, i) => F.S(i / 14, a))); c.lineWidth = R * .032 * (.35 + .65 * ca); c.strokeStyle = PIN; c.stroke(); }
  for (const s of [-.8, 0, .8]) { const a = wrap(F.al + s + .4), ca = Math.cos(a); if (ca < .12) continue;                                          // seams of the puffy panels
    poly(c, Array.from({ length: 11 }, (_, i) => F.S(.42 + .58 * i / 10, a))); c.lineWidth = R * .04; c.strokeStyle = 'rgba(28,38,62,.5)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .6, 1.25, .4); c.fill();
  const [hx, hy] = F.P(F.sd * .5, e1 + .1); c.beginPath(); c.ellipse(hx, hy, R * .08, R * .3, F.ang + .3 * F.sd, 0, TAU); c.fillStyle = 'rgba(255,255,255,.2)'; c.fill();
  c.restore();
  // leather goggle strap around the crown
  const s0 = o.e0 + .03, s1 = o.e0 + .2;
  F.ring(s0, s1, 1.035); c.fillStyle = STRAP; c.fill(); c.save(); F.ring(s0, s1, 1.035); c.clip(); c.fillStyle = F.shade(s0, 1.2, .38); c.fill();
  c.setLineDash([R * .06, R * .045]); F.arc((s0 + s1) / 2, 1.035); c.lineWidth = R * .022; c.strokeStyle = 'rgba(240,200,150,.6)'; c.stroke(); c.setLineDash([]); c.restore();
  F.ring(s0, s1, 1.035); c.lineWidth = A.Hd.wOut * .9; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis;
  // short black bill: half-moon under the front edge of the crown (sticks out sideways when the head turns)
  const bx = .55 * F.fx, bw = .62 * (1 - .22 * Math.abs(F.fx)), dd = .15, edgeY = x => o.e0 - F.kk * o.r0 * Math.sqrt(Math.max(0, 1 - (x / o.r0) ** 2)), yb0 = edgeY(clamp(bx, -o.r0, o.r0));
  const bill = []; for (let i = 0; i <= 20; i++) { const th = Math.PI + Math.PI * i / 20; bill.push(F.P(bx + bw * Math.cos(th), yb0 + .01 + dd * Math.sin(th))); }
  for (let i = 20; i >= 0; i--) { const x = bx - bw + 2 * bw * i / 20; bill.push(F.P(x, Math.abs(x) < o.r0 ? edgeY(x) + .02 : o.e0)); }
  poly(c, bill); c.closePath(); c.fillStyle = '#23262f'; c.fill(); c.lineWidth = A.Hd.wOut * 1.1; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  poly(c, Array.from({ length: 13 }, (_, i) => { const th = Math.PI * 1.15 + Math.PI * .7 * i / 12; return F.P(bx + bw * .82 * Math.cos(th), yb0 + .01 + dd * .62 * Math.sin(th)); })); c.lineWidth = R * .025; c.strokeStyle = 'rgba(255,255,255,.2)'; c.stroke();
  // round brass goggles on the strap
  const gx = .3 * F.fx, gy = o.e0 + .26, gys = gy - F.kk * F.rAt(gy) * .9, K = F.kx, rr = .27;
  { const a = F.P(gx - .08 * K, gys), b = F.P(gx + .08 * K, gys); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineWidth = R * .09; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .05; c.strokeStyle = BRASS; c.stroke(); }
  for (const sg of [-1, 1]) {
    const [x, y] = F.P(gx + sg * .32 * K, gys);
    c.beginPath(); c.ellipse(x, y, rr * R * K, rr * R, F.ang, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = A.Hd.wOut * .95; c.strokeStyle = OUT; c.stroke();
    const g = c.createLinearGradient(x - R * .1, y + R * .12, x + R * .1, y - R * .12); g.addColorStop(0, '#3d4a3c'); g.addColorStop(1, '#8b9878');
    c.beginPath(); c.ellipse(x, y, rr * .66 * R * K, rr * .66 * R, F.ang, 0, TAU); c.fillStyle = g; c.fill(); c.lineWidth = R * .03; c.strokeStyle = BRASSD; c.stroke();
    c.beginPath(); c.ellipse(x, y, rr * .5 * R * K, rr * .5 * R, F.ang, 2.2, 3.4); c.lineWidth = R * .035; c.strokeStyle = 'rgba(255,255,255,.65)'; c.stroke();
    for (const t of [.6, 2.2, 3.8, 5.4]) { c.beginPath(); c.arc(x + Math.cos(t) * rr * .84 * R * K, y + Math.sin(t) * rr * .84 * R, R * .018, 0, TAU); c.fillStyle = BRASSD; c.fill(); }
  }
  c.restore();
}
// sideburns + tufts at the ears (one merged fuzzy shape on side sg); the far side is drawn behind the head
const chopFar = (Hd, sg) => Hd.back > .5 || sg * Hd.fx > .45;
function chop(Hd, sg) {
  Hd.frame(c => {
    const fx = Hd.fx, s = clamp(1 - sg * fx * .55, .45, 1.25), x0 = sg * .9 + fx * .24, cy = -.36;
    const P = [() => furPath(c, x0, cy, .32 * s, .48, -sg * .12, 11, .2, 4 + sg), () => furPath(c, x0 - sg * .02 * s, .22, .17 * s, .15, sg * .3, 6, .3, 7 + sg)];
    merged(c, P, WHT, LWH(Hd));
    const [lx, ly] = lightH(Hd); c.save(); P[0](); c.clip(); const g = c.createLinearGradient(x0 + lx * .45, cy + ly * .45, x0 - lx * .45, cy - ly * .45);
    g.addColorStop(0, 'rgba(206,198,232,0)'); g.addColorStop(1, 'rgba(176,166,214,.8)'); c.fillStyle = g; c.fillRect(x0 - 1, -1.2, 2, 2); c.restore();
    c.strokeStyle = 'rgba(140,130,175,.85)'; c.lineWidth = .032; c.lineCap = 'round';
    for (const [dx, dy, l] of [[-.08, .05, .16], [.07, -.2, .18], [-.03, -.36, .12], [.1, .5, .1]]) { c.beginPath(); c.moveTo(x0 + sg * dx * s, cy + dy + l * .5); c.quadraticCurveTo(x0 + sg * (dx + .06) * s, cy + dy, x0 + sg * (dx + .02) * s, cy + dy - l * .5); c.stroke(); }
  });
}
// bushy white eyebrows (replace the rig line): fuzzy band between the inner and outer end of the brow, driven by E
function bushyBrows(c, E, ey) {
  const a = clamp(E.browA); if (a < .03) return;
  for (const sg of [-1, 1]) {
    const x = sg * .29, yb = ey + .37 + E.browY + E.browAsym * sg * .07, yi = yb - E.browTilt * .1, yo = yb + E.browTilt * .06, xi = x - sg * .2, xo = x + sg * .27;
    const cx = (xi + xo) / 2, cy = (yi + yo) / 2 + .015, rot = Math.atan2(yo - yi, xo - xi), p = () => furPath(c, cx, cy, Math.abs(xo - xi) / 2 + .03, .085, rot, 8, .32, sg > 0 ? 11 : 17, .55);
    c.save(); c.globalAlpha *= a; p(); c.lineWidth = .075; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke(); p(); c.fillStyle = WHT; c.fill();
    c.beginPath(); c.moveTo(xi + sg * .06, yi - .02); c.quadraticCurveTo(cx, cy - .05, xo - sg * .06, yo - .01); c.lineWidth = .025; c.strokeStyle = 'rgba(150,140,180,.8)'; c.stroke(); c.restore();
  }
}
function oldCostume(B) {
  const c = B.c, pinV = (p0, p1, v0, v1, n) => { for (let i = 0; i <= n; i++) B.vline(lerp(p0, p1, i / n), v0, v1, .0105, PIN); };
  // overalls: trousers all around (up to v .6), high at the back, bib at the front; white shirt (base) above them
  B.band(0, .6, HK); pinV(-Math.PI, Math.PI, 0, .6, 46);
  B.panel(2.05, TAU - 2.05, .55, .88, HK, 10); pinV(2.05, TAU - 2.05, .55, .88, 16);
  B.poly([[-.56, .5], [.56, .5], [.5, .8], [-.5, .8]], HK, null); pinV(-.52, .52, .5, .8, 12);
  B.poly([[-.56, .55], [-.5, .8], [.5, .8], [.56, .55]], null, OUT, .006);
  c.setLineDash([.01, .007]); B.curve([[-.47, .78], [0, .78], [.47, .78]], .0035, 'rgba(255,255,255,.55)'); c.setLineDash([]);
  // suspenders with brass buttons; crossed at the back
  for (const sg of [-1, 1]) {
    B.poly([[sg * .34, .79], [sg * .5, .79], [sg * .62, 1], [sg * .46, 1]], HK, OUT, .005); B.curve([[sg * .42, .79], [sg * .54, 1]], .0105, PIN);
    B.spot(sg * .42, .79, c => { c.beginPath(); c.moveTo(-.024, .02); c.lineTo(.024, .02); c.lineTo(.016, -.012); c.lineTo(-.016, -.012); c.closePath(); c.lineWidth = .009; c.strokeStyle = BRASS; c.stroke(); c.lineWidth = .003; c.strokeStyle = BRASSD; c.stroke();
      c.beginPath(); c.arc(0, -.022, .016, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = .004; c.strokeStyle = BRASSD; c.stroke(); c.beginPath(); c.arc(-.005, -.017, .005, 0, TAU); c.fillStyle = 'rgba(255,255,255,.8)'; c.fill(); });
    B.curve([[Math.PI - sg * .55, .62], [Math.PI, .76], [Math.PI + sg * .5, 1.0]], .04, HKD); B.curve([[Math.PI - sg * .55, .62], [Math.PI, .76], [Math.PI + sg * .5, 1.0]], .012, PIN);
  }
  B.hline(.6, .007, 'rgba(20,24,40,.55)', 1.0, 2.05); B.hline(.6, .007, 'rgba(20,24,40,.55)', -2.05, -1.0);
  // bib pocket and watch chain
  B.poly([[-.26, .55], [.26, .55], [.27, .7], [-.27, .7]], '#53698a', OUT, .005); c.setLineDash([.009, .006]); B.curve([[-.24, .675], [.24, .675]], .0032, 'rgba(255,255,255,.6)'); c.setLineDash([]);
  const CH = [[.25, .69], [.36, .6], [.5, .5], [.64, .44], [.78, .45], [.9, .5]];
  B.curve(CH, .016, '#6b4a12'); c.setLineDash([.012, .006]); B.curve(CH, .011, GOLD); c.setLineDash([]);
  // patches
  const patch = (ph, v, w, h, r, col) => B.spot(ph, v, c => { c.rotate(r); c.fillStyle = col; c.fillRect(-w / 2, -h / 2, w, h); c.lineWidth = .005; c.strokeStyle = OUT; c.strokeRect(-w / 2, -h / 2, w, h);
    c.setLineDash([.007, .006]); c.lineWidth = .003; c.strokeStyle = 'rgba(255,255,255,.75)'; c.strokeRect(-w / 2 + .008, -h / 2 + .008, w - .016, h - .016); c.setLineDash([]);
    c.strokeStyle = OUT; c.lineWidth = .003; for (const [x, y] of [[-w / 2, 0], [w / 2, -h / 4], [0, h / 2]]) { c.beginPath(); c.moveTo(x - .008, y - .008); c.lineTo(x + .008, y + .008); c.moveTo(x + .008, y - .008); c.lineTo(x - .008, y + .008); c.stroke(); } });
  patch(-.6, .33, .085, .075, .25, '#8ea2be'); patch(-.43, .22, .06, .055, -.3, '#a3b5cd'); patch(.62, .17, .06, .05, .15, '#7d92b0');
  // red polka-dot neckerchief tied at the neck
  B.band(.85, 1, RED2);
  B.poly([[-.5, .93], [.5, .93], [0, .63]], RED2, OUT, .006);
  for (const [ph, v] of [[0, .69], [-.1, .77], [.1, .77], [-.21, .85], [0, .84], [.21, .85], [-.34, .9], [.34, .9], [-1.1, .93], [1.1, .93], [-1.6, .95], [1.6, .95], [2.4, .95], [-2.4, .95], [Math.PI, .93]])
    B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .011, 0, TAU); c.fillStyle = '#fbf6ee'; c.fill(); });
  for (const sg of [-1, 1]) B.poly([[0, .88], [sg * .2, .94], [sg * .24, .84], [sg * .06, .85]], RED2, OUT, .006);
  B.spot(0, .87, c => { c.beginPath(); c.ellipse(0, 0, .026, .022, 0, 0, TAU); c.fillStyle = '#b01f30'; c.fill(); c.lineWidth = .006; c.strokeStyle = OUT; c.stroke(); });
}

export const OLD = {
  name: 'old', base: '#eceef3', hairCol: null, brow: 'rgba(0,0,0,0)', browMin: 1, eyeY: -.1, bow: .5,
  G: { R: .26, TL: .66, BW: .2, th: .24, sh: .24, ua: .29, fa: .28, shW: .19, shDrop: .2, hipW: .1, foot: .08, ankle: .065, handL: .135, handW: .1, cuffL: .085, bootK: 1.12 }, bodyW: 1.55, top: .62, flare: 1.05,
  wp: egg(.42, .62),
  hat: { e0: .78, h: .48, r0: 1.0, r1: 1.22, dome: .78, col: HK, colD: HKD, colL: HKL, tilt: -.12, k: .17, deco: capDeco },
  hair(Hd) {   // from behind: white hair under the cap with a fuzzy lower edge
    if (Hd.back > .3) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); for (let i = 0; i <= 14; i++) { const x = -1.1 + 2.2 * i / 14, y = -.28 + .05 * Math.sin(i * 2.1); i ? c.quadraticCurveTo(x - .08, y - .07, x, y) : c.moveTo(x, y); } c.lineWidth = .05; c.strokeStyle = 'rgba(150,140,180,.8)'; c.stroke(); c.globalAlpha = 1; });
  },
  hairBack(Hd) { for (const sg of [-1, 1]) if (chopFar(Hd, sg)) chop(Hd, sg); },
  hairTop(Hd) { for (const sg of [-1, 1]) if (!chopFar(Hd, sg)) chop(Hd, sg); },
  face(c, E) { bushyBrows(c, E, OLD.eyeY); },
  costume: oldCostume,
  hand: ['#9a5a2c'], glove: { col: '#9a5a2c', cuff: '#b8733a', flare: .55 }, boot: { col: '#1c1b22', sole: '#0e0d12', lace: null },
  EX: {
    calm: { open: .55, lidTilt: .4, browA: 1, browTilt: .5, browY: -.03, smile: -.4, mw: .12 },          // perpetually grumpy
    deadpan: { open: .5, lidTilt: .3, browA: 1, browTilt: .35, smile: -.25, mw: .11 },
    smug: { open: .4, lidTilt: .2, browA: 1, browAsym: .9, browTilt: .2, smile: .8, mouthX: .9, mw: .16 },
  },
};

// ═══ FIREMAN ═════════════════════════════════════════════════════════════════════════════════════════════════════
const NAVY = '#272d4b', NAVYD = '#161a30', NAVYL = '#46507c', CURL = '#1b1a20', LTH = '#4b3324', LTHD = '#2f2017', SHIRT = '#eee2c4';

function beanieDeco(c, A) {
  const F = hatFrame(A, FIREMAN.hat, c), { R, e1, o } = F;
  c.save(); F.crown(); c.clip(); F.ribs(o.e0, e1 + o.r1 * o.dome * .5, 1, .55, 28, .045, 'rgba(10,12,28,.55)'); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .5, .7, .4); c.fill(); c.restore();
  const y0 = o.e0 - .02, y1 = o.e0 + .12;
  F.ring(y0, y1, 1.08, 1.06); c.fillStyle = NAVY; c.fill(); c.save(); F.ring(y0, y1, 1.08, 1.06); c.clip(); F.ribs(y0, y1, 1.08, 1.06, 30, .05, 'rgba(8,10,24,.7)'); c.restore();
  F.ring(y0, y1, 1.08, 1.06); c.lineWidth = A.Hd.wOut * 1.0; c.strokeStyle = OUT; c.stroke();
  const [x, y] = F.P(0, e1 + o.r1 * o.dome + .04), kr = R * .1; c.beginPath(); c.arc(x, y, kr, 0, TAU); c.lineWidth = F.lw; c.strokeStyle = OUT; c.stroke(); c.fillStyle = NAVYL; c.fill();
}
// black curls at the ear on side sg (cluster of circles with a shared outline and light swirls)
function curls(Hd, sg) {
  Hd.frame(c => {
    const fx = Hd.fx, s = clamp(1 - sg * fx * .55, .4, 1.25), dx = fx * .2;
    const P = []; for (let i = 0; i < 5; i++) { const a = .62 - i * .21, r = .088 + .018 * hash(i * 5.3 + sg); P.push([sg * Math.cos(a) * (.97 + .05 * (i % 2)) * (.8 + .2 * s) + dx, Math.sin(a) * .98, r * (.75 + .25 * s)]); }
    merged(c, P.map(([x, y, r]) => () => { c.beginPath(); c.arc(x, y, r, 0, TAU); }), CURL, LWH(Hd));
    c.strokeStyle = '#5a5670'; c.lineWidth = .03; c.lineCap = 'round'; for (const [x, y, r] of P) { c.beginPath(); c.arc(x - .01, y + .01, r * .48, .6, 3.9); c.stroke(); }
  });
}
const curlFar = (Hd, sg) => Hd.back > .5 || sg * Hd.fx > .45;
function firemanCostume(B) {
  const c = B.c;
  // leather apron: wide lower part (the panel wraps around the body) + bib, cord at the waist, neck straps
  B.panel(-1.02, 1.02, 0, .5, LTH, 22); B.poly([[-.46, .49], [.46, .49], [.42, .84], [-.42, .84]], LTH, null);
  for (const sg of [-1, 1]) B.vline(sg * 1.02, 0, .5, .007, OUT);
  B.curve([[-.46, .5], [-.42, .84], [.42, .84], [.46, .5]], .006, OUT);
  c.setLineDash([.01, .007]); B.curve([[-.4, .53], [-.37, .8], [.37, .8], [.4, .53]], .0035, 'rgba(240,200,150,.45)'); c.setLineDash([]);
  for (let i = 0; i < 14; i++) { const ph = (hash(i * 7.7) - .5) * 1.7, v = .04 + .42 * hash(i * 3.3 + 1), r = .02 + .03 * hash(i * 5.1), dk = i % 3 ? 'rgba(18,10,6,.16)' : 'rgba(150,112,80,.13)';
    B.spot(ph, v, c => { c.beginPath(); c.ellipse(0, 0, r * 2.2, r * .7, (hash(i) - .5) * .8, 0, TAU); c.fillStyle = dk; c.fill(); }); }
  B.vline(-.62, .02, .47, .012, 'rgba(110,80,56,.22)'); B.vline(.55, .05, .45, .01, 'rgba(18,10,6,.25)');
  B.poly([[-.24, .56], [.24, .56], [.23, .7], [-.23, .7]], LTHD, OUT, .005); c.setLineDash([.009, .006]); B.curve([[-.2, .68], [.2, .68]], .003, 'rgba(240,200,150,.5)'); c.setLineDash([]);
  B.hline(.47, .02, LTHD, 1.0, 2.6); B.hline(.47, .02, LTHD, -2.6, -1.0);                                                          // cord at the waist
  for (const sg of [-1, 1]) { B.poly([[sg * .3, .83], [sg * .4, .83], [sg * .36, 1], [sg * .26, 1]], LTHD, OUT, .004); B.spot(sg * .36, .825, c => { c.beginPath(); c.arc(0, 0, .012, 0, TAU); c.fillStyle = '#9a9488'; c.fill(); c.lineWidth = .004; c.strokeStyle = OUT; c.stroke(); }); }
  for (const sg of [-1, 1]) { B.curve([[Math.PI - sg * .3, 1.0], [Math.PI, .74], [Math.PI + sg * .45, .48]], .035, LTHD); }                     // straps crossing at the back
  B.spot(Math.PI, .47, c => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .03, 0, .03, .016, sg * .3, 0, TAU); c.fillStyle = LTHD; c.fill(); } c.beginPath(); c.moveTo(-.01, 0); c.lineTo(0, -.06); c.moveTo(.01, 0); c.lineTo(.035, -.055); c.lineWidth = .012; c.strokeStyle = LTHD; c.stroke(); });
  B.poly([[-.09, 1], [.09, 1], [0, .9]], '#d9cba8', 'rgba(80,60,40,.5)', .004); for (const v of [.95, 1.01]) B.spot(0, v, c => { c.beginPath(); c.arc(0, 0, .007, 0, TAU); c.fillStyle = '#b8a888'; c.fill(); });   // shirt neckline
}

export const FIREMAN = {
  name: 'fireman', base: SHIRT, hairCol: null, brow: '#1b1a20',
  G: { R: .26, TL: .9, BW: .2, th: .36, sh: .36, ua: .35, fa: .35, shW: .22, shDrop: .24, hipW: .11, foot: .095, handL: .14, handW: .1, cuffL: .06, bootK: 1.1 }, bodyW: 1.85, top: .7, flare: 1.04,
  wp: egg(.4, .66),
  hat: { e0: .78, h: .3, r0: .62, r1: .54, dome: .8, col: NAVY, colD: NAVYD, colL: NAVYL, tilt: .1, k: .2, deco: beanieDeco },
  hair(Hd) {   // from behind: curly black hair under the cap
    if (Hd.back > .02) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, .9); c.lineTo(1.2, .9); for (let i = 0; i <= 10; i++) { const x = 1.2 - 2.4 * i / 10; c.lineTo(x, -.3 - .1 * Math.abs(Math.sin(i * 1.7))); } c.closePath(); c.fillStyle = CURL; c.fill();
      c.strokeStyle = '#55526a'; c.lineWidth = .035; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(-.8 + i * .2, .05 + .3 * (i % 3) / 2, .07, .5, 3.9); c.stroke(); } c.globalAlpha = 1; });
  },
  hairBack(Hd) { for (const sg of [-1, 1]) if (curlFar(Hd, sg)) curls(Hd, sg); },
  hairTop(Hd) { for (const sg of [-1, 1]) if (!curlFar(Hd, sg)) curls(Hd, sg); },
  face(c) {   // two soot smears on the cheeks
    for (const [x, y, r, a] of [[.5, -.3, .16, .3], [-.48, -.33, .14, -.2]]) { const g = c.createRadialGradient(x, y, 0, x, y, r * 1.2); g.addColorStop(0, 'rgba(56,52,64,.62)'); g.addColorStop(.55, 'rgba(56,52,64,.4)'); g.addColorStop(1, 'rgba(56,52,64,0)');
      c.beginPath(); c.ellipse(x, y, r * 1.25, r, a, 0, TAU); c.fillStyle = g; c.fill(); for (let i = 0; i < 4; i++) { c.beginPath(); c.arc(x + (hash(i + x * 9) - .5) * r * 1.4, y + (hash(i * 3 + y * 7) - .5) * r, .022, 0, TAU); c.fillStyle = 'rgba(40,36,48,.55)'; c.fill(); } }
  },
  costume: firemanCostume,
  hand: ['#35302f'], glove: { col: '#35302f', cuff: '#24201f', flare: .25 }, boot: { col: '#24222a', sole: '#111014', lace: null },
  EX: {
    calm: { open: .5, smile: -.08, mw: .09 },                                                            // good-natured, half-closed lids
    smile: { open: .55, smile: .8, mw: .17 },
  },
};

// ═══ ENGINEER ═══════════════════════════════════════════════════════════════════════════════════════════════
// Example of a character made by copying a def (see the skill's characters.md §3): no hat, hair combed back with grey temples,
// a teal work coat with lapels, a cream shirt collar and a brick-red tie, a breast pocket on his left chest with a chocolate bar, brown shoes.
const COAT = '#2f7f86', COATD = '#1f5c62', COATL = '#4fa5aa', TIE = '#a8352a', SHIRT2 = '#efe3c4', HAIR2 = '#3a2a22', GREY2 = '#a9a39a';
function engineerCostume(B) {
  const c = B.c;
  B.band(0, 1, COAT);
  B.vline(.04, 0, .8, .008, 'rgba(10,30,34,.75)');                                                               // front edge of the coat
  B.vline(Math.PI, .02, .85, .006, 'rgba(10,30,34,.4)');                                                          // back seam
  B.hline(.03, .006, 'rgba(10,30,34,.5)');                                                                        // hem
  for (const v of [.2, .36, .52, .68]) B.spot(.1, v, c => { c.beginPath(); c.arc(0, 0, .016, 0, TAU); c.fillStyle = '#d9c9a0'; c.fill(); c.lineWidth = .004; c.strokeStyle = '#6e5a36'; c.stroke(); });
  // lower pockets with flaps
  for (const sg of [-1, 1]) { const a = sg * .35, b = sg * .85;
    B.poly([[a, .1], [b, .1], [b, .26], [a, .26]], null, 'rgba(10,30,34,.8)', .006);
    B.poly([[a - sg * .02, .24], [b + sg * .02, .24], [b + sg * .02, .29], [a - sg * .02, .29]], COATD, OUT, .005); }
  // breast pocket on his left chest with a chocolate bar (brick red and cream wrapper) sticking out by a third
  B.poly([[.4, .64], [.58, .64], [.58, .82], [.4, .82]], '#9a3526', OUT, .005);
  B.poly([[.4, .76], [.58, .76], [.58, .82], [.4, .82]], SHIRT2, OUT, .005);
  B.poly([[.32, .56], [.68, .56], [.68, .7], [.32, .7]], COAT, 'rgba(10,30,34,.85)', .006);
  c.setLineDash([.01, .007]); B.curve([[.35, .685], [.65, .685]], .003, 'rgba(255,240,210,.55)'); c.setLineDash([]);
  // shirt collar, tie, lapels
  B.poly([[-.16, 1], [.16, 1], [0, .7]], SHIRT2, null);
  B.poly([[-.035, .97], [.035, .97], [.05, .74], [0, .68], [-.05, .74]], TIE, OUT, .005);
  B.poly([[-.045, 1], [.045, 1], [.03, .95], [-.03, .95]], '#8a2a20', OUT, .004);
  for (const sg of [-1, 1]) { B.poly([[sg * .16, 1], [sg * .5, .98], [sg * .28, .8], [sg * .02, .62]], COATL, OUT, .006);
    B.poly([[sg * .03, 1], [sg * .17, 1], [sg * .1, .9]], SHIRT2, OUT, .004); }
}
export const ENGINEER = {
  name: 'engineer', base: COAT, hairCol: HAIR2, brow: '#2a1d16', browMin: 1,
  G: { TL: .58, BW: .2, th: .35, sh: .35, ua: .3, fa: .29, shW: .14, shDrop: .15, hipW: .08, foot: .09, handL: .13, handW: .09, cuffL: .05 }, bodyW: 1.25, top: .86, flare: 1.0,
  hair(Hd) {                                                                                                       // combed back: dark hair at the sides, a thin band over the crown
    Hd.side(-1, -.3, .5, .2, HAIR2); Hd.side(1, -.3, .5, .2, HAIR2);
    Hd.frame(c => { c.beginPath(); c.moveTo(-1.3, .66); for (let i = 0; i <= 10; i++) { const x = -1 + 2 * i / 10; c.lineTo(x, .62 + .05 * Math.sin(i * 1.9)); } c.lineTo(1.3, .66); c.lineTo(1.3, 1.4); c.lineTo(-1.3, 1.4); c.closePath(); c.fillStyle = HAIR2; c.fill(); });
  },
  costume: engineerCostume,
  hand: ['#f4f1ea'], mitten: { col: '#f4f1ea', cuff: '#d8d2c4', knit: '#ffffff' }, boot: { col: '#6b3f22', sole: '#2a180e', lace: '#d9c09a' },
  EX: { calm: { open: .62, browA: 1, smile: .2, mw: .12 }, surprise: { wide: 1, browA: 1, browY: .18, browTilt: -.2, smile: 0, mopen: .5, mw: .08 } },
};

// ═══ shared helpers for the characters below ════════════════════════════════════════════════════════════════════
// round button with a rim and a glint
const button = (B, ph, v, r = .017, col = BRASS, dk = BRASSD) => B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fillStyle = col; c.fill(); c.lineWidth = .006; c.strokeStyle = dk; c.stroke();
  c.beginPath(); c.arc(-r * .3, r * .3, r * .32, 0, TAU); c.fillStyle = 'rgba(255,255,255,.7)'; c.fill(); });
// hair seen from behind: fills the head from the crown down to height y (head units), ragged lower edge, optional light strands; call from hair()
function nape(Hd, col, y = -.3, o = {}) {
  if (Hd.back < .02) return; const { top = 1.3, jag = .06, seed = 1.3, colL } = o;
  Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, top); c.lineTo(1.2, top); for (let i = 0; i <= 12; i++) { const x = 1.2 - 2.4 * i / 12; c.lineTo(x, y - jag * Math.abs(Math.sin(i * seed))); }
    c.lineTo(-1.2, top); c.closePath(); c.fillStyle = col; c.fill();
    if (colL) { c.globalAlpha = Hd.back * .6; c.strokeStyle = colL; c.lineWidth = .04; c.lineCap = 'round'; for (let i = 0; i < 6; i++) { const x = -.6 + i * .24, y0 = Math.min(top, .9) - .15; c.beginPath(); c.moveTo(x, y0); c.quadraticCurveTo(x + .06, (y0 + y) / 2, x - .02, y + .1); c.stroke(); } }
    c.globalAlpha = 1; });
}
// front sticker on a hat (badge): position on the front surface at height y, slides with the face and fades out from behind
const hatFront = (F, y, dx = 0) => F.P((dx * F.kx) + .45 * F.fx, y - F.kk * F.rAt(y) * .95);
// visor (peak) under the front edge of the crown: half-moon of width bw and depth dd (R units), sticks out sideways when the head turns
function visor(c, F, col, bw = .62, dd = .15, trim) {
  const { o } = F, bx = .55 * F.fx, w = bw * (1 - .22 * Math.abs(F.fx)), edgeY = x => o.e0 - F.kk * o.r0 * Math.sqrt(Math.max(0, 1 - (x / o.r0) ** 2)), yb0 = edgeY(clamp(bx, -o.r0, o.r0));
  const pts = []; for (let i = 0; i <= 20; i++) { const th = Math.PI + Math.PI * i / 20; pts.push(F.P(bx + w * Math.cos(th), yb0 + .01 + dd * Math.sin(th))); }
  for (let i = 20; i >= 0; i--) { const x = bx - w + 2 * w * i / 20; pts.push(F.P(x, Math.abs(x) < o.r0 ? edgeY(x) + .02 : o.e0)); }
  poly(c, pts); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = F.Hd.wOut * 1.1; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
  poly(c, Array.from({ length: 13 }, (_, i) => { const th = Math.PI * 1.15 + Math.PI * .7 * i / 12; return F.P(bx + w * .82 * Math.cos(th), yb0 + .01 + dd * .62 * Math.sin(th)); }));
  c.lineWidth = F.R * (trim ? .04 : .025); c.strokeStyle = trim || 'rgba(255,255,255,.2)'; c.stroke();
}
// shared fuzzy shape on the head (beard, sideburns): outlines first, then fills, then strands
function fuzz(Hd, parts, col, strand) {
  Hd.frame(c => { const P = parts.map(([x, y, rx, ry, rot, n, amp, seed]) => () => furPath(c, x, y, rx, ry, rot, n, amp, seed)); merged(c, P, col, LWH(Hd));
    const [lx, ly] = lightH(Hd); c.save(); c.beginPath(); for (const p of P) p(); c.clip(); const g = c.createLinearGradient(lx * .6, ly * .6, -lx * .6, -ly * .6); g.addColorStop(0, 'rgba(255,250,240,.12)'); g.addColorStop(1, 'rgba(30,22,50,.3)'); c.fillStyle = g; c.fillRect(-2, -2, 4, 4); c.restore();
    if (strand) { c.strokeStyle = strand; c.lineWidth = .03; c.lineCap = 'round'; parts.forEach(([x, y, rx, ry], j) => { for (let i = 0; i < 4; i++) { const sx = x + (hash(j * 9 + i) - .5) * rx * 1.2, sy = y + (hash(j * 5 + i * 3) - .5) * ry * 1.1; c.beginPath(); c.moveTo(sx, sy + .08); c.quadraticCurveTo(sx + .05, sy, sx, sy - .09); c.stroke(); } }); }
  });
}

// ═══ SHOWMAN ═══════════════════════════════════════════════════════════════════════════════════════════════════════
// Fairground showman: flat straw boater with a navy and red band, ginger hair, red and cream striped jacket, navy bow tie, a yellow ticket in the breast pocket; white gloves.
const GING = '#d8742a', GINGL = '#f2a35e', RED3 = '#c8323a', RED3D = '#8e1d25', NAVY3 = '#27304f', STRAW = '#ecd27a', STRAWD = '#b9973f', STRAWL = '#fbeeb0', CRM3 = '#f6efe0';
function boaterDeco(c, A) {
  const F = hatFrame(A, SHOWMAN.hat, c), { R, o } = F;
  c.save(); F.crown(); c.clip(); c.lineCap = 'round';                                                                        // woven straw: rings on the crown above the band
  for (let y = o.e0 + o.bandH + .05; y < F.e1 - .02; y += .06) { F.arc(y, 1); c.lineWidth = R * .016; c.strokeStyle = 'rgba(150,112,36,.5)'; c.stroke(); }
  F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .5, 1, .3); c.fill(); c.restore();
  for (const s of [1.13, 1.27, 1.41]) { F.arc(o.e0, s); c.lineWidth = R * .018; c.strokeStyle = 'rgba(150,112,36,.55)'; c.stroke(); }  // rings on the front of the brim
}
function showmanCostume(B) {
  const c = B.c;
  B.band(0, .25, NAVY3); B.vline(0, 0, .24, .012, 'rgba(0,0,0,.45)');                                                       // trousers
  B.band(.23, 1, CRM3); for (let i = 0; i < 18; i++) B.vline(i / 18 * TAU + .175, .23, 1, .034, RED3);                       // fairground stripes all round the jacket
  B.hline(.235, .012, RED3D); B.vline(Math.PI, .24, .85, .006, 'rgba(90,20,24,.4)');
  B.poly([[0, .46], [.5, 1], [-.5, 1]], '#fbfaf6', 'rgba(60,50,40,.45)', .007);                                              // shirt in the opening
  for (const sg of [-1, 1]) B.poly([[0, .46], [sg * .2, .7], [sg * .64, 1], [sg * .34, 1]], CRM3, RED3D, .008);              // lapels
  for (const sg of [-1, 1]) B.poly([[0, .8], [sg * .26, .87], [sg * .26, .73]], NAVY3, OUT, .008); button(B, 0, .8, .02, '#34406a', OUT);   // bow tie
  for (const v of [.31, .4]) button(B, .05, v, .018);
  B.poly([[-.6, .66], [-.92, .66], [-.9, .57], [-.62, .57]], RED3, OUT, .006);                                                // breast pocket with a ticket (his right)
  B.spot(-.76, .69, c => { c.rotate(-.18); c.fillStyle = '#ffd24a'; c.fillRect(-.032, -.04, .064, .08); c.lineWidth = .005; c.strokeStyle = '#8a6410'; c.strokeRect(-.032, -.04, .064, .08);
    c.setLineDash([.006, .005]); c.beginPath(); c.moveTo(-.032, .015); c.lineTo(.032, .015); c.stroke(); c.setLineDash([]); c.fillStyle = RED3; c.beginPath(); c.arc(0, -.012, .012, 0, TAU); c.fill(); });
  B.spot(.72, .69, c => { for (let i = 0; i < 5; i++) { const a = i / 5 * TAU; c.beginPath(); c.arc(Math.cos(a) * .018, Math.sin(a) * .018, .016, 0, TAU); c.fillStyle = RED3; c.fill(); c.lineWidth = .004; c.strokeStyle = OUT; c.stroke(); }   // carnation
    c.beginPath(); c.arc(0, 0, .01, 0, TAU); c.fillStyle = '#ffd24a'; c.fill(); });
}
export const SHOWMAN = {
  name: 'showman', base: CRM3, hairCol: null, brow: '#8a4315', browMin: 1,
  G: { TL: .58, BW: .19, th: .36, sh: .36, ua: .31, fa: .3, shW: .13, shDrop: .14, hipW: .075, foot: .085, handL: .13, handW: .088, cuffL: .055 }, bodyW: 1.22, top: .84, flare: 1.0,
  hat: { e0: .64, h: .36, r0: .84, r1: .84, brim: 1.34, col: STRAW, colD: STRAWD, colL: STRAWL, band: NAVY3, band2: RED3, bandH: .2, tilt: -.14, k: .2, brimLine: 'rgba(150,112,36,.55)', deco: boaterDeco },
  hair(Hd) { Hd.side(-1, -.3, .7, .2, GING); Hd.side(1, -.3, .7, .2, GING); nape(Hd, GING, -.32, { colL: GINGL }); },
  face(c) { c.fillStyle = 'rgba(200,110,60,.55)'; for (const [x, y] of [[-.5, -.26], [-.44, -.34], [-.56, -.36], [.5, -.26], [.44, -.34], [.56, -.36]]) { c.beginPath(); c.arc(x, y, .025, 0, TAU); c.fill(); } },   // freckles
  costume: showmanCostume,
  hand: ['#f6f3ec'], glove: { col: '#f6f3ec', cuff: '#e0dbd0', flare: .35 }, boot: { col: '#2a2228', sole: '#0e0d12', lace: '#e8e2d4' },
  EX: {
    calm: { open: .7, browA: 1, browY: .04, smile: .75, mw: .17 },                                                                // permanent salesman's smile
    smile: { open: .75, browA: 1, browY: .06, smile: 1, mopen: .45, teeth: 1, mw: .26 },
    smug: { open: .5, browA: 1, browAsym: .9, smile: .9, mouthX: .9, mw: .17 },
  },
};

// ═══ TYCOON ════════════════════════════════════════════════════════════════════════════════════════════════════════
// Rich rival: short and wide, tall grey top hat with a gold band, big black waxed moustache, burgundy tailcoat, gold waistcoat with a double watch chain, white gloves.
const COAT4 = '#7a1d2e', COAT4D = '#4e1120', GOLD4 = '#d8a544', GOLD4D = '#8a6410', INK = '#1b1a20';
function topHatDeco(c, A) {
  const F = hatFrame(A, TYCOON.hat, c), { R, o } = F, sd = Math.sign(A.Hd.l2[0] * F.mj[0] + A.Hd.l2[1] * F.mj[1]) || 1;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .5, 1, .38); c.fill();
  const [hx, hy] = F.P(-sd * .45, o.e0 + o.h * .6); c.beginPath(); c.ellipse(hx, hy, R * .06, R * .36, F.ang, 0, TAU); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.restore();
  F.arc(o.e0 + o.bandH, 1.02); c.lineWidth = R * .025; c.strokeStyle = GOLD4D; c.stroke();
}
export const TYCOON = {
  name: 'tycoon', base: COAT4, hairCol: null, brow: INK, browMin: 1, mouthY: -.66, eyeY: -.06,
  G: { TL: .54, BW: .21, th: .27, sh: .27, ua: .28, fa: .27, shW: .2, shDrop: .17, hipW: .1, foot: .085, handL: .13, handW: .095, cuffL: .05, bootK: 1.05 }, bodyW: 1.42, top: .8, flare: 1.05,
  hat: { e0: .64, h: 1.0, r0: .8, r1: .9, brim: 1.22, col: '#737885', colD: '#3f434d', colL: '#aeb3c0', band: GOLD4, bandH: .2, tilt: .12, k: .2, brimLine: 'rgba(30,30,40,.5)', deco: topHatDeco },
  hair(Hd) { Hd.side(-1, -.3, .7, .18, INK); Hd.side(1, -.3, .7, .18, INK); nape(Hd, INK, -.3, { colL: '#4a4856' }); },
  face(c, E) {   // big black moustache with waxed, curled tips (sits above the mouth)
    const s = E.smile * .03; c.save(); c.translate(0, -.2);
    for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.2); c.bezierCurveTo(sg * .12, -.14, sg * .3, -.2, sg * .4, -.16 + s); c.bezierCurveTo(sg * .47, -.12 + s, sg * .47, -.04 + s, sg * .4, -.02 + s);
      c.bezierCurveTo(sg * .43, -.1 + s, sg * .36, -.3, sg * .16, -.33); c.bezierCurveTo(sg * .08, -.34, sg * .02, -.3, 0, -.27); c.closePath(); c.fillStyle = INK; c.fill(); }
    c.beginPath(); c.moveTo(-.2, -.2); c.quadraticCurveTo(-.1, -.17, -.03, -.22); c.lineWidth = .025; c.strokeStyle = '#5a5866'; c.stroke(); c.restore(); },
  costume(B) {
    const c = B.c;
    B.band(0, .2, '#23232b'); B.band(.18, 1, COAT4);
    B.poly([[0, .2], [.5, .5], [.44, 1], [-.44, 1], [-.5, .5]], GOLD4, GOLD4D, .007);                                          // gold waistcoat
    for (const [ph, v] of [[-.3, .42], [.3, .42], [-.33, .62], [.33, .62], [0, .32], [0, .52]]) B.spot(ph, v, c => { c.beginPath(); c.moveTo(0, .03); c.lineTo(.02, 0); c.lineTo(0, -.03); c.lineTo(-.02, 0); c.closePath(); c.fillStyle = '#b8862a'; c.fill(); });
    for (const v of [.3, .42, .54]) button(B, .04, v, .016, '#fff3c4', GOLD4D);
    B.poly([[0, .66], [.3, 1], [-.3, 1]], '#fbfaf6', 'rgba(60,50,40,.45)', .007); B.poly([[-.16, .9], [.16, .9], [.1, .74], [0, .68], [-.1, .74]], '#fbfaf6', OUT, .008); button(B, 0, .8, .02, RED3, '#6a1016');   // cravat with a pin
    for (const sg of [-1, 1]) B.poly([[sg * .5, .5], [sg * .44, 1], [sg * .8, 1], [sg * .74, .62]], '#16161c', OUT, .007);  // black satin lapels
    B.curve([[.06, .5], [.2, .43], [.38, .42], [.52, .47]], .012, '#f0c860'); B.curve([[.06, .5], [.22, .38], [.4, .37], [.52, .47]], .012, '#f0c860');   // double watch chain
    B.poly([[.86, .7], [1.1, .7], [1.08, .63], [.88, .63]], '#fbfaf6', OUT, .006);                                             // handkerchief
    B.hline(.19, .011, COAT4D); for (const sg of [-1, 1]) B.vline(sg * 1.25, .2, .9, .009, COAT4D);
    B.poly([[Math.PI - .12, .19], [Math.PI + .12, .19], [Math.PI + .03, .55], [Math.PI - .03, .55]], COAT4D, null);            // tail split at the back
    for (const sg of [-1, 1]) button(B, Math.PI + sg * .25, .56, .016, GOLD4, GOLD4D);
  },
  hand: ['#f6f3ec'], glove: { col: '#f6f3ec', cuff: '#ded8cc', flare: .3 }, boot: { col: '#18171d', sole: '#0b0a0e', lace: null },
  EX: {
    calm: { open: .45, lidTilt: .15, browA: 1, browAsym: .6, smile: .45, mouthX: .6, mw: .14 },                                   // smug by default
    angry: { open: .65, lidTilt: .95, browA: 1, browTilt: 1, browY: -.08, smile: -.9, mw: .16 },
  },
};

// ═══ STOKER ════════════════════════════════════════════════════════════════════════════════════════════════════════
// Young stoker: no hat, spiky straw-blond hair, soot on the cheeks, navy-striped sailor shirt, denim bib overalls with brass buttons and a leather patch; dark gloves.
const BLOND = '#e2bb52', BLONDL = '#f6e08e', BLONDD = '#a98326', DEN = '#3b63a2', DEND = '#254678', DENL = '#7fa2d6';
// spiky hair over the crown: arc above the head + a jagged fringe
const spiky = (Hd, o) => Hd.frame(c => { const { a0 = .2, a1 = Math.PI - .2, r = 1.1, y = .5, n = 5, amp = .17, col, colL, wild = 1 } = o, [lx] = lightH(Hd), pts = [];
  for (let i = 0; i <= 26; i++) { const a = a0 + (a1 - a0) * i / 26, rr = r + wild * (i % 2 ? .07 : -.015); pts.push([Math.cos(a) * rr, Math.sin(a) * rr]); }
  const x1 = Math.cos(a1) * .98, x0 = Math.cos(a0) * .98, ye = Math.sin(a0) * .98; for (let i = 0; i <= n * 2; i++) { const q = i / (n * 2), k = Math.pow(Math.sin(q * Math.PI), .6); pts.push([x1 + (x0 - x1) * q, ye + (y - ye) * k + (i % 2 ? -amp : amp * .4) * k]); }
  c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.lineJoin = 'round'; c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = col; c.fill();
  if (colL) { c.strokeStyle = colL; c.lineWidth = .05; c.globalAlpha = .7; for (const q of [.3, .5, .7]) { const x = (x1 + (x0 - x1) * q) + lx * .12; c.beginPath(); c.moveTo(x, y + .22); c.quadraticCurveTo(x + .05, .85, x + .02, .98); c.stroke(); } c.globalAlpha = 1; } });
export const STOKER = {
  name: 'stoker', base: '#f1ece0', hairCol: null, brow: '#8a6a1e', browMin: 1, capShade: .56,
  G: { TL: .52, BW: .19, th: .345, sh: .345, ua: .31, fa: .3, shW: .14, shDrop: .15, hipW: .08, foot: .088, handL: .13, handW: .092, cuffL: .05 }, bodyW: 1.15, top: .86, flare: 1.02,
  hair(Hd) { Hd.side(-1, -.1, 1.1, .17, BLOND); Hd.side(1, -.1, 1.1, .17, BLOND); },
  hairTop(Hd) { spiky(Hd, { col: BLOND, colL: Hd.back > .5 ? BLONDD : BLONDL, y: Hd.back > .5 ? -.42 : .56, n: Hd.back > .5 ? 7 : 5, amp: Hd.back > .5 ? .1 : .17 }); },   // from behind the hair reaches the nape
  face(c) { for (const [x, y, r, a] of [[-.6, -.42, .12, .5], [.52, -.5, .1, -.4], [.66, .16, .07, .2]]) { c.beginPath(); c.ellipse(x, y, r * 1.5, r, a, 0, TAU); c.fillStyle = 'rgba(44,40,50,.34)'; c.fill(); } },   // soot
  costume(B) {
    B.band(0, 1, '#f1ece0'); for (const v of [.6, .68, .76, .84, .92]) B.hline(v, .024, '#2c3f6e');                         // sailor stripes
    B.band(0, .52, DEN); B.panel(-.6, .6, .5, .82, DEN, 12); B.poly([[-.6, .5], [.6, .5], [.6, .82], [-.6, .82]], null, DEND, .009);   // bib overalls
    for (const sg of [-1, 1]) { B.panel(sg * .5 - .1, sg * .5 + .1, .8, 1, DEN, 4); button(B, sg * .5, .79, .02); }
    B.panel(Math.PI - .38, Math.PI - .18, .5, 1, DEN, 3); B.panel(Math.PI + .18, Math.PI + .38, .5, 1, DEN, 3);
    B.poly([[-.3, .74], [.3, .74], [.26, .6], [-.26, .6]], DEND, DENL, .006); B.vline(0, 0, .5, .011, DEND); B.hline(.52, .012, DENL, -3.1, 3.1);
    for (const sg of [-1, 1]) { B.hline(.3, .011, DEND, sg * .7, sg * 1.2); B.vline(sg * .62, .02, .5, .006, DENL); }
    B.poly([[.75, .2], [1.0, .2], [1.0, .08], [.75, .08]], '#8a5a34', '#4a2c14', .006);                                        // leather patch
    B.spot(-.35, .2, c => { c.beginPath(); c.ellipse(0, 0, .06, .03, .4, 0, TAU); c.fillStyle = 'rgba(30,26,34,.28)'; c.fill(); });   // soot smudge
  },
  hand: ['#3a3236'], glove: { col: '#4a3e3a', cuff: '#2f2725', flare: .3 }, boot: { col: '#2a2420', sole: '#0f0c0a', lace: '#b8a888' },
  EX: {
    calm: { open: .75, browA: 1, browY: .04, smile: .55, mw: .15 },                                                               // eager
    smile: { open: .8, browA: 1, browY: .08, smile: 1, mopen: .5, teeth: 1, mw: .27 },
  },
};

// ═══ MAYOR ═════════════════════════════════════════════════════════════════════════════════════════════════════════
// Town mayor: bald and shiny with white sideburns and a grey fringe at the back, black robe with an ermine collar, gold chain with a medal, red sash; black gloves.
const ROBE = '#1e1f27', GREYH = '#c9cdd6', GREYHD = '#9a9fab', GOLD5 = '#e0ae45';
// grey sideburn tuft at the ear on side sg (the far one is drawn behind the head, as for OLD)
function mayorChop(Hd, sg) { const s = clamp(1 - sg * Hd.fx * .55, .45, 1.25); fuzz(Hd, [[sg * .88 + Hd.fx * .22, -.06, .13 * s, .28, sg * .12, 9, .22, 3 + sg]], GREYH, GREYHD); }
export const MAYOR = {
  name: 'mayor', base: ROBE, hairCol: null, brow: '#7b808c', browMin: 1, mouthY: -.6,
  G: { TL: .6, BW: .21, th: .31, sh: .31, ua: .29, fa: .28, shW: .19, shDrop: .18, hipW: .1, foot: .085, handL: .13, handW: .095, cuffL: .06, bootK: 1.05 }, bodyW: 1.38, top: .74, flare: 1.14,
  hair(Hd) {
    if (Hd.back > .02) Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath();                                                // grey fringe round the back of the bald head
      for (let i = 0; i <= 16; i++) { const x = -1.1 + 2.2 * i / 16; c.lineTo(x, .02 + .05 * Math.sin(i * 1.7)); } for (let i = 16; i >= 0; i--) { const x = -1.1 + 2.2 * i / 16; c.lineTo(x, -.46 - .06 * Math.abs(Math.sin(i * 1.3))); }
      c.closePath(); c.fillStyle = GREYH; c.fill(); c.strokeStyle = GREYHD; c.lineWidth = .035; c.stroke(); c.globalAlpha = 1; });
    Hd.frame(c => { c.beginPath(); c.ellipse(-.3 + .3 * Hd.fx, .68, .2, .07, .45, 0, TAU); c.fillStyle = 'rgba(255,255,255,.95)'; c.fill(); c.beginPath(); c.arc(-.02 + .3 * Hd.fx, .78, .035, 0, TAU); c.fill(); });   // shine
  },
  hairBack(Hd) { for (const sg of [-1, 1]) if (chopFar(Hd, sg)) mayorChop(Hd, sg); },
  hairTop(Hd) { for (const sg of [-1, 1]) if (!chopFar(Hd, sg)) mayorChop(Hd, sg); },
  face(c, E) { const s = E.smile * .03; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.3); c.bezierCurveTo(sg * .16, -.24, sg * .34, -.3, sg * .36, -.52 + s);   // walrus moustache above the mouth
      c.bezierCurveTo(sg * .28, -.47, sg * .14, -.46, 0, -.42); c.closePath(); c.fillStyle = GREYH; c.fill(); c.lineWidth = .035; c.strokeStyle = OUT; c.lineJoin = 'round'; c.stroke();
      c.beginPath(); c.moveTo(sg * .08, -.34); c.quadraticCurveTo(sg * .2, -.33, sg * .28, -.45); c.lineWidth = .025; c.strokeStyle = GREYHD; c.stroke(); }
    c.beginPath(); c.moveTo(-.3, -.86); c.quadraticCurveTo(0, -.95, .3, -.86); c.lineWidth = .04; c.strokeStyle = 'rgba(40,36,60,.5)'; c.stroke();   // double chin
    c.beginPath(); c.ellipse(0, -.3, .1, .075, 0, 0, TAU); c.fillStyle = 'rgba(230,120,130,.35)'; c.fill(); },                // rosy nose
  costume(B) {
    const CH = [[-.62, .76], [-.45, .62], [-.22, .5], [0, .46], [.22, .5], [.45, .62], [.62, .76]];
    B.band(0, 1, ROBE); for (const ph of [-1.1, -.55, .55, 1.1, Math.PI - .5, Math.PI + .5]) B.vline(ph, 0, .74, .008, 'rgba(120,124,150,.5)');   // robe folds
    B.vline(0, 0, .74, .01, 'rgba(0,0,0,.6)');
    B.poly([[.5, .98], [.95, .98], [-.4, .16], [-.72, .16]], '#c0222b', '#7a1016', .007);                                       // sash
    B.band(.74, 1, '#f6f3ea'); for (let i = 0; i < 16; i++) B.spot(i / 16 * TAU + .1, .8 + (i % 2) * .09, c => { c.beginPath(); c.ellipse(0, 0, .012, .022, .3, 0, TAU); c.fillStyle = ROBE; c.fill(); });   // ermine
    B.hline(.74, .012, 'rgba(60,50,40,.5)');
    B.curve(CH, .03, GOLD4D); B.curve(CH, .019, GOLD5);                                                                        // chain of office
    for (let i = 1; i < CH.length - 1; i++) B.spot(CH[i][0], CH[i][1], c => { c.beginPath(); c.arc(0, 0, .014, 0, TAU); c.fillStyle = GOLD5; c.fill(); c.lineWidth = .004; c.strokeStyle = GOLD4D; c.stroke(); });
    B.spot(0, .4, c => { c.beginPath(); c.arc(0, 0, .055, 0, TAU); c.fillStyle = GOLD5; c.fill(); c.lineWidth = .009; c.strokeStyle = GOLD4D; c.stroke(); c.beginPath(); c.arc(0, 0, .03, 0, TAU); c.fillStyle = '#c0222b'; c.fill();
      c.beginPath(); c.arc(-.015, .015, .012, 0, TAU); c.fillStyle = 'rgba(255,255,255,.6)'; c.fill(); });
  },
  hand: ['#25252c'], glove: { col: '#2a2a32', cuff: '#1a1a20', flare: .3 }, boot: { col: '#18171d', sole: '#0b0a0e', lace: null },
  EX: {
    calm: { open: .55, lidTilt: .1, browA: 1, browY: .03, smile: .3, mw: .16 },                                                    // pompous
    proud: { open: .4, browA: 1, browY: .08, browTilt: -.2, smile: .9, mw: .2 },
  },
};

// ═══ AVIATOR ═══════════════════════════════════════════════════════════════════════════════════════════════════════
// Pilot: brown leather flying cap with fleece trim, brass goggles and two ear flaps, teal bomber jacket with a shearling collar, mustard knitted scarf; brown gloves and boots.
const AVCREAM = '#efe1bd', TEAL = '#2c7c99', TEALD = '#1d5a72', LEATH = '#7a4a2a', LEATHD = '#4f2e18', LEATHL = '#a5703f', SCARF = '#f2b41c', SCARFD = '#c98b0c', LENS = '#8fb6a8';
function flyCapDeco(c, A) {
  const F = hatFrame(A, AVIATOR.hat, c), { R, o, e1 } = F, lw = A.Hd.wOut;
  c.save(); c.lineCap = 'round';                                                                                            // seams over the crown
  for (const s0 of [0, .9, -.9]) { const a = wrap(F.al + s0), ca = Math.cos(a); if (ca < .1) continue;
    poly(c, Array.from({ length: 12 }, (_, i) => F.S(.06 + .88 * i / 11, a))); c.lineWidth = R * .035 * (.4 + .6 * ca); c.strokeStyle = 'rgba(40,20,8,.55)'; c.stroke(); }
  F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .6, 1.1, .3); c.fill(); c.restore();
  const y0 = o.e0 - .02, y1 = o.e0 + .11;                                                                                   // fleece trim at the rim
  F.ring(y0, y1, 1.05); c.fillStyle = AVCREAM; c.fill(); c.save(); F.ring(y0, y1, 1.05); c.clip();
  for (let i = 0; i < 26; i++) { const a = -HP + Math.PI * (i + .5) / 26, p = F.P(F.rAt(y0) * 1.05 * Math.sin(a), (y0 + y1) / 2 - F.kk * F.rAt(y0) * Math.cos(a)); c.beginPath(); c.arc(p[0], p[1], R * .055, 0, TAU); c.fillStyle = i % 2 ? '#fbf1d6' : '#e6d3a4'; c.fill(); }
  c.restore(); F.ring(y0, y1, 1.05); c.lineWidth = lw * .9; c.strokeStyle = OUT; c.stroke();
  const s0 = o.e0 + .2, s1 = o.e0 + .3;                                                                                     // goggle strap
  F.ring(s0, s1, 1.04); c.fillStyle = '#3a2416'; c.fill(); F.ring(s0, s1, 1.04); c.lineWidth = lw * .7; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; const kx = F.kx, cy = (s0 + s1) / 2 + .02, yy = cy - F.kk * .9;                          // goggles on the front of the crown
  for (const sg of [-1, 1]) { const [gx, gy] = F.P(sg * .36 * kx + .5 * F.fx, yy), rr = R * .21;
    c.beginPath(); c.ellipse(gx, gy, rr * kx, rr, F.ang, 0, TAU); c.fillStyle = BRASS; c.fill(); c.lineWidth = lw; c.strokeStyle = OUT; c.stroke();
    c.beginPath(); c.ellipse(gx, gy, rr * .66 * kx, rr * .66, F.ang, 0, TAU); c.fillStyle = LENS; c.fill(); c.lineWidth = lw * .55; c.strokeStyle = BRASSD; c.stroke();
    c.beginPath(); c.ellipse(gx - rr * .22 * kx, gy + rr * .22, rr * .2 * kx, rr * .13, F.ang - .5, 0, TAU); c.fillStyle = 'rgba(255,255,255,.75)'; c.fill(); }
  const [b0x, b0y] = F.P(-.1 * kx + .5 * F.fx, yy), [b1x, b1y] = F.P(.1 * kx + .5 * F.fx, yy);
  c.beginPath(); c.moveTo(b0x, b0y); c.lineTo(b1x, b1y); c.lineWidth = R * .07; c.strokeStyle = OUT; c.stroke(); c.lineWidth = R * .04; c.strokeStyle = BRASS; c.stroke(); c.restore();
}
// ear flaps hanging from the cap rim (static; S.flaps [L, R] in rad swings them outwards if a film animates them)
function earFlaps(Hd, S) {
  const F = (S && S.flaps) || [0, 0], fx = Hd.fx;
  for (const sg of [-1, 1]) {
    if (sg * fx > .45 && Hd.back < .5) continue;                                                                             // the far flap hides behind the head
    const a = (sg > 0 ? F[0] : F[1]) * sg, x0 = sg * (.9 - .25 * Math.abs(fx) * (sg * fx < 0 ? 1 : 0)) + fx * .15, y0 = .44;
    Hd.frame(cc => { cc.save(); cc.translate(x0, y0); cc.rotate(a); const w = .32, h = .62;
      cc.beginPath(); cc.moveTo(-w / 2, 0); cc.lineTo(-w / 2, -h + w / 2); cc.quadraticCurveTo(-w / 2, -h, 0, -h); cc.quadraticCurveTo(w / 2, -h, w / 2, -h + w / 2); cc.lineTo(w / 2, 0); cc.closePath();
      cc.lineWidth = .1; cc.strokeStyle = OUT; cc.lineJoin = 'round'; cc.stroke(); cc.fillStyle = LEATH; cc.fill();
      cc.beginPath(); cc.moveTo(-sg * w * .5, -.02); cc.lineTo(-sg * w * .5, -h + w * .55); cc.quadraticCurveTo(-sg * w * .5, -h + .03, -sg * w * .1, -h + .04); cc.lineWidth = .06; cc.strokeStyle = AVCREAM; cc.stroke();
      cc.beginPath(); cc.ellipse(sg * .04, -h * .45, .035, h * .3, 0, 0, TAU); cc.fillStyle = 'rgba(255,220,170,.22)'; cc.fill(); cc.restore(); });
  }
}
function aviatorCostume(B) {
  const c = B.c;
  B.band(0, 1, TEAL);
  B.band(0, .09, TEALD); for (let p = -1.5; p <= 1.5; p += .12) B.vline(p, .005, .085, .006, 'rgba(10,40,52,.6)');            // ribbed waistband
  B.vline(0, .09, .8, .012, 'rgba(10,36,48,.9)'); B.vline(.012, .1, .78, .006, 'rgba(220,226,232,.9)');                     // zip
  for (const sg of [-1, 1]) B.poly([[sg * .28, .22], [sg * .44, .44], [sg * .5, .4], [sg * .34, .18]], TEALD, OUT, .006);    // slanted welt pockets
  B.vline(Math.PI, .1, .8, .007, 'rgba(10,36,48,.5)');
  const EDGE = [[.04, .74], [.25, .72], [.6, .78], [1.1, .82], [1.5, .84]], edge = [];                                       // shearling collar
  for (const sg of [-1, 1]) { B.poly([[sg * .05, .97], ...EDGE.map(([p, v]) => [sg * p, v]), [sg * 1.5, .97]], AVCREAM, null);
    for (let i = 0; i < EDGE.length - 1; i++) { const [p0, v0] = EDGE[i], [p1, v1] = EDGE[i + 1], n = Math.max(2, Math.round((p1 - p0) / .09)); for (let j = 0; j < n; j++) edge.push([sg * lerp(p0, p1, j / n), lerp(v0, v1, j / n)]); } }
  B.band(.84, 1, AVCREAM); for (let i = 0; i < 16; i++) edge.push([1.55 + i / 15 * (TAU - 3.1), .84]);
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .032, 0, TAU); c.lineWidth = .016; c.strokeStyle = OUT; c.stroke(); });
  for (const [ph, v] of edge) B.spot(ph, v, c => { c.beginPath(); c.arc(0, 0, .032, 0, TAU); c.fillStyle = '#ecdcb2'; c.fill(); c.beginPath(); c.arc(-.008, .01, .014, 0, TAU); c.fillStyle = 'rgba(255,250,232,.75)'; c.fill(); });
  // the scarf: knitted band round the neck, two static tails hanging down the front, knot
  B.band(.885, .985, SCARF); for (let p = -1.6; p <= 1.6; p += .09) B.vline(p, .89, .98, .007, 'rgba(160,100,0,.45)'); B.hline(.885, .012, OUT); B.hline(.985, .01, OUT);
  for (const [a, b, c2, d, vb] of [[.1, .26, .4, .22, .36], [.22, .36, .58, .44, .5]]) {
    B.poly([[a, .87], [b, .87], [c2, vb], [d, vb - .02]], SCARF, OUT, .012);
    for (let v = vb + .06; v < .84; v += .07) B.curve([[lerp(d, a, (v - vb) / (.87 - vb)), v], [lerp(c2, b, (v - vb) / (.87 - vb)), v]], .006, 'rgba(160,100,0,.5)');
    for (let i = 0; i <= 4; i++) { const ph = lerp(d, c2, i / 4); B.curve([[ph, vb - .01 + .02 * (i / 4)], [ph + .01, vb - .07 + .02 * (i / 4)]], .016, SCARFD); }                       // fringe
  }
  B.spot(.18, .87, c => { c.beginPath(); c.ellipse(0, 0, .11, .075, .2, 0, TAU); c.fillStyle = SCARF; c.fill(); c.lineWidth = .012; c.strokeStyle = OUT; c.stroke();
    for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(i * .035, -.06); c.lineTo(i * .035, .06); c.lineWidth = .006; c.strokeStyle = 'rgba(160,100,0,.5)'; c.stroke(); } });
}
export const AVIATOR = {
  name: 'aviator', base: TEAL, hairCol: null, brow: '#2b1d14', browMin: 1, faceY: -.16, mouthY: -.46,
  G: { R: .27, TL: .58, BW: .2, th: .335, sh: .335, ua: .3, fa: .29, shW: .14, shDrop: .14, hipW: .08, foot: .09, ankle: .062, handL: .13, handW: .092, cuffL: .05, shRise: .06, bootK: 1.08 }, bodyW: 1.34, top: .86, flare: 1.04,
  hat: { e0: .5, h: .22, r0: .97, r1: .9, dome: .72, col: LEATH, colD: LEATHD, colL: LEATHL, tilt: -.06, k: .17, deco: flyCapDeco },
  hair(Hd) { nape(Hd, '#4a2e1e', -.3, { top: .6, colL: '#6e4a30' }); },
  extra: earFlaps,
  costume: aviatorCostume,
  hand: [LEATH], glove: { col: '#7a4628', cuff: '#5a3220', flare: .22 }, boot: { col: '#6a3d22', sole: '#2b211c', lace: '#e6d8b8' },
  EX: {
    calm: { open: .8, browA: 1, smile: .35, mw: .14 },
    smug: { open: .5, browA: 1, browAsym: .95, browY: .02, smile: .9, mouthX: .9, mw: .17 },                                       // cheeky
    laugh: { squint: .95, browA: 1, browY: .08, browTilt: -.25, smile: 1, mopen: .8, teeth: 1, tongue: 1, mw: .29 },
    angry: { open: .62, lidTilt: .75, browA: 1, browTilt: .7, browY: -.05, smile: .1, mw: .14 },                                  // determined rather than angry
  },
};

// ═══ NURSE ═════════════════════════════════════════════════════════════════════════════════════════════════════════
// Nurse: small white cap with a red cross, dark brown hair in a bun, light blue dress, white apron with a red cross on the bib, fob watch; pale blue gloves, white shoes.
const NBLUE = '#8fb8dc', NBLUED = '#5f88b0', NHAIR = '#4a2c20', NHAIRL = '#7a4e38', NRED = '#d22c36', NWHITE = '#fbfaf6';
const redCross = (c, s, col = NRED) => { c.fillStyle = col; c.fillRect(-s * .33, -s, s * .66, s * 2); c.fillRect(-s, -s * .33, s * 2, s * .66); };
function nurseCapDeco(c, A) {
  const F = hatFrame(A, NURSE.hat, c), { R, o } = F;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .5, 1, .22); c.fill(); c.restore();
  const y0 = o.e0 - .02, y1 = o.e0 + .1;                                                                                    // turned-up rim
  F.ring(y0, y1, 1.05, 1.04); c.fillStyle = '#ffffff'; c.fill(); F.ring(y0, y1, 1.05, 1.04); c.lineWidth = A.Hd.wOut * .8; c.strokeStyle = OUT; c.stroke();
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis; const [x, y] = hatFront(F, o.e0 + .3); c.translate(x, y); c.rotate(F.ang); c.scale(F.kx, 1); c.fillStyle = OUT; c.fillRect(-R * .07, -R * .19, R * .14, R * .38); c.fillRect(-R * .19, -R * .07, R * .38, R * .14); redCross(c, R * .15); c.restore();
}
// hair bun on the back of the head: behind the head from the front and side, over it from behind
function bun(Hd) { Hd.frame(c => { const x = -Hd.fx * .92, y = .02, r = .3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.lineWidth = LWH(Hd); c.strokeStyle = OUT; c.stroke(); c.fillStyle = NHAIR; c.fill();
  c.strokeStyle = NHAIRL; c.lineWidth = .04; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r * .55, .4, 2.6); c.stroke(); c.beginPath(); c.arc(x, y, r * .35, 3.6, 5.6); c.stroke(); }); }
function nurseCostume(B) {
  const c = B.c;
  B.band(0, 1, NBLUE); for (let i = 0; i < 12; i++) B.vline(i / 12 * TAU + .26, 0, .38, .008, NBLUED);                       // skirt pleats
  B.hline(.03, .012, NBLUED);
  B.panel(-1.05, 1.05, .04, .42, NWHITE, 22); for (const sg of [-1, 1]) B.vline(sg * 1.05, .04, .42, .007, OUT); B.hline(.04, .007, 'rgba(60,70,90,.5)', -1.05, 1.05);   // apron skirt
  B.band(.4, .46, NWHITE); B.hline(.4, .006, 'rgba(60,70,90,.55)'); B.hline(.46, .006, 'rgba(60,70,90,.55)');                // waistband, bow at the back
  B.spot(Math.PI, .43, c => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .04, 0, .045, .025, sg * .3, 0, TAU); c.fillStyle = NWHITE; c.fill(); c.lineWidth = .005; c.strokeStyle = OUT; c.stroke(); }
    c.beginPath(); c.moveTo(-.01, 0); c.lineTo(-.03, -.09); c.moveTo(.01, 0); c.lineTo(.04, -.085); c.lineWidth = .02; c.strokeStyle = NWHITE; c.stroke(); });
  B.poly([[-.42, .45], [.42, .45], [.38, .82], [-.38, .82]], NWHITE, OUT, .006);                                             // bib with a red cross
  B.spot(0, .64, c => redCross(c, .065));
  for (const sg of [-1, 1]) B.poly([[sg * .3, .81], [sg * .4, .81], [sg * .48, 1], [sg * .38, 1]], NWHITE, OUT, .005);       // straps
  B.poly([[-.16, 1], [.16, 1], [0, .88]], NWHITE, OUT, .006);                                                                 // round white collar
  for (const sg of [-1, 1]) B.poly([[0, .97], [sg * .3, 1], [sg * .32, .9], [sg * .1, .9]], NWHITE, OUT, .006);
  B.spot(-.55, .74, c => { c.beginPath(); c.moveTo(0, .05); c.lineTo(0, .015); c.lineWidth = .006; c.strokeStyle = '#a89b70'; c.stroke();   // fob watch
    c.beginPath(); c.arc(0, -.01, .026, 0, TAU); c.fillStyle = '#d9c98a'; c.fill(); c.lineWidth = .006; c.strokeStyle = '#7a6a30'; c.stroke(); c.beginPath(); c.arc(0, -.01, .017, 0, TAU); c.fillStyle = NWHITE; c.fill();
    c.beginPath(); c.moveTo(0, -.01); c.lineTo(0, .002); c.moveTo(0, -.01); c.lineTo(.008, -.012); c.lineWidth = .003; c.strokeStyle = OUT; c.stroke(); });
}
export const NURSE = {
  name: 'nurse', base: NBLUE, hairCol: null, brow: NHAIR, browMin: 1,
  G: { TL: .56, BW: .17, th: .355, sh: .355, ua: .29, fa: .28, shW: .12, shDrop: .14, hipW: .07, foot: .078, handL: .12, handW: .082, cuffL: .045, bootK: .95 }, bodyW: 1.2, top: .74, flare: 1.32,
  hat: { e0: .58, h: .2, r0: .98, r1: .94, dome: .5, col: '#f7f6f2', colD: '#cfcbd6', colL: '#ffffff', tilt: .1, k: .17, deco: nurseCapDeco },
  hairBack(Hd) { if (Hd.back <= .5) bun(Hd); },
  hair(Hd) {
    Hd.side(-1, -.2, .75, .2, NHAIR); Hd.side(1, -.2, .75, .2, NHAIR);
    Hd.frame(c => { c.beginPath(); c.moveTo(-1.3, .58); c.quadraticCurveTo(-.5, .82, .08, .62); c.quadraticCurveTo(.5, .82, 1.3, .52); c.lineTo(1.3, 1.4); c.lineTo(-1.3, 1.4); c.closePath(); c.fillStyle = NHAIR; c.fill();   // parted fringe
      c.strokeStyle = NHAIRL; c.lineWidth = .035; c.lineCap = 'round'; for (const x of [-.6, -.3, .35, .65]) { c.beginPath(); c.moveTo(x, .72); c.quadraticCurveTo(x + .08, .85, x + .02, .97); c.stroke(); } });
    nape(Hd, NHAIR, -.25, { colL: NHAIRL });
  },
  hairTop(Hd) { if (Hd.back > .5) bun(Hd); },
  face(c, E) {   // eyelashes and rosy cheeks
    for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .5, -.32, .12, .075, 0, 0, TAU); c.fillStyle = 'rgba(240,120,140,.38)'; c.fill();
      if (E.wide < .5 && E.squint < .85 && E.blink < .55) for (const d of [0, .08]) { c.beginPath(); c.moveTo(sg * (.47 + d * .4), .01 + d * .2); c.lineTo(sg * (.56 + d * .5), .08 + d * .1); c.lineWidth = .04; c.strokeStyle = OUT; c.stroke(); } } },
  costume: nurseCostume,
  hand: ['#a9d6e8'], glove: { col: '#a9d6e8', cuff: '#86bcd2', flare: .1 }, boot: { col: '#f1f1f4', sole: '#9aa0aa', lace: null },
  EX: {
    calm: { open: .8, browA: 1, browY: .03, smile: .45, mw: .14 },                                                                 // kind
    worry: { wide: .9, browA: 1, browY: .1, browTilt: -.75, smile: -.5, mw: .12 },
    angry: { open: .6, lidTilt: .6, browA: 1, browTilt: .75, browY: -.05, smile: -.6, mw: .12 },                                  // stern
  },
};

// ═══ CAPTAIN ═══════════════════════════════════════════════════════════════════════════════════════════════════════
// Ship captain: white peaked cap with a black visor, gold braid and an anchor badge, full grey beard and moustache, navy double-breasted coat with gold buttons and epaulettes; brown gloves.
const CNAVY = '#1f2b4d', CNAVYD = '#141c34', CNAVYL = '#34467a', BEARD = '#8b8d97', BEARDS = '#5e606c', GOLD6 = '#e2b24a', GOLD6D = '#8a6418';
function captainCapDeco(c, A) {
  const F = hatFrame(A, CAPTAIN.hat, c), { R, o } = F;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .6, 1.1, .25); c.fill(); c.restore();
  F.arc(o.e0 + o.bandH * .55, 1.02); c.lineWidth = R * .05; c.strokeStyle = GOLD6; c.stroke();                                 // gold cord on the band
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis;
  visor(c, F, '#15151b', .66, .17, GOLD6);
  const [x, y] = hatFront(F, o.e0 + .22); c.translate(x, y); c.rotate(F.ang); c.scale(F.kx, 1); const s = R * .2;               // anchor badge in a laurel oval
  c.beginPath(); c.ellipse(0, 0, s, s * 1.08, 0, 0, TAU); c.fillStyle = GOLD6; c.fill(); c.lineWidth = A.Hd.wOut * .7; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.ellipse(0, 0, s * .7, s * .78, 0, 0, TAU); c.fillStyle = '#1d1f2c'; c.fill();
  c.strokeStyle = GOLD6; c.lineWidth = s * .14; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, -s * .55); c.lineTo(0, s * .45); c.moveTo(-s * .28, -s * .32); c.lineTo(s * .28, -s * .32);
  c.moveTo(-s * .42, s * .1); c.quadraticCurveTo(-s * .35, s * .5, 0, s * .5); c.quadraticCurveTo(s * .35, s * .5, s * .42, s * .1); c.stroke();
  c.beginPath(); c.arc(0, -s * .62, s * .12, 0, TAU); c.stroke(); c.restore();
}
// full beard: chin part + sideburns as one fuzzy shape; slides with the face like the drawing does
function beard(Hd) { const x = Hd.fx * .2; fuzz(Hd, [[x, -1.0, .58, .3, 0, 12, .18, 3], [x - .7 * (1 - .3 * Math.max(0, Hd.fx)), -.56, .22, .4, .25, 8, .2, 5], [x + .7 * (1 - .3 * Math.max(0, -Hd.fx)), -.56, .22, .4, -.25, 8, .2, 7]], BEARD, BEARDS); }
export const CAPTAIN = {
  name: 'captain', base: CNAVY, hairCol: null, brow: '#4e505c', browMin: 1, mouthY: -.52, eyeY: -.04,
  G: { TL: .62, BW: .21, th: .3, sh: .3, ua: .3, fa: .29, shW: .17, shDrop: .17, hipW: .09, foot: .088, handL: .135, handW: .1, cuffL: .07, bootK: 1.08 }, bodyW: 1.5, top: .72, flare: 1.0,
  wp: egg(.45, .7),
  hat: { e0: .6, h: .36, r0: .92, r1: 1.14, col: '#f4f2ec', colD: '#c9c5bd', colL: '#ffffff', band: '#1d1f2c', bandH: .17, tilt: .08, k: .24, deco: captainCapDeco },
  hair(Hd) { Hd.side(-1, -.3, .6, .16, BEARD); Hd.side(1, -.3, .6, .16, BEARD); nape(Hd, BEARD, -.45, { colL: '#b4b6be' }); },
  hairBack(Hd) { if (Hd.back > .5) beard(Hd); },
  hairTop(Hd) { if (Hd.back <= .5) beard(Hd); },
  face(c, E) {   // moustache over the beard, above the mouth
    const s = E.smile * .02; for (const sg of [-1, 1]) { c.beginPath(); c.moveTo(0, -.29); c.quadraticCurveTo(sg * .2, -.23, sg * .4, -.42 + s); c.quadraticCurveTo(sg * .2, -.39, 0, -.37); c.closePath(); c.fillStyle = BEARD; c.fill(); c.lineWidth = .03; c.strokeStyle = OUT; c.stroke(); } },
  costume(B) {
    const c = B.c;
    B.band(0, 1, CNAVY); B.vline(Math.PI, .02, .8, .007, 'rgba(0,0,0,.4)'); B.hline(.03, .008, CNAVYD);
    B.poly([[-.12, .15], [.32, .15], [.32, .84], [-.12, .84]], null, CNAVYD, .008);                                            // double-breasted front panel
    for (const v of [.28, .44, .6]) for (const ph of [-.26, .26]) button(B, ph, v, .02, GOLD6, GOLD6D);
    B.poly([[0, .64], [.24, 1], [-.24, 1]], '#fbfaf6', 'rgba(60,50,40,.45)', .006); B.poly([[-.04, .97], [.04, .97], [.05, .76], [0, .7], [-.05, .76]], '#15151b', OUT, .005);   // shirt and black tie
    for (const sg of [-1, 1]) B.poly([[sg * .06, .62], [sg * .36, .8], [sg * .62, 1], [sg * .3, 1]], CNAVYL, OUT, .007);       // lapels
    for (const sg of [-1, 1]) { B.poly([[sg * .62, .2], [sg * .98, .2], [sg * .98, .25], [sg * .62, .25]], CNAVYD, OUT, .005); }   // pocket flaps
    for (const sg of [-1, 1]) B.spot(sg * 1.32, .93, c => { c.fillStyle = GOLD6; c.fillRect(-.07, -.03, .14, .05); c.lineWidth = .006; c.strokeStyle = GOLD6D; c.strokeRect(-.07, -.03, .14, .05);   // epaulettes
      for (let i = 0; i < 7; i++) { c.beginPath(); c.moveTo(-.06 + i * .02, -.03); c.lineTo(-.06 + i * .02, -.075); c.lineWidth = .009; c.strokeStyle = GOLD6; c.stroke(); } });
    for (const sg of [-1, 1]) for (const v of [.1, .14]) B.hline(v, .01, GOLD6, sg * .4 - .25, sg * .4 + .25);              // gold rings on the hem
  },
  hand: ['#6b4a2e'], glove: { col: '#6b4a2e', cuff: '#4e3420', flare: .4 }, boot: { col: '#18171d', sole: '#0b0a0e', lace: null },
  EX: {
    calm: { open: .5, lidTilt: .1, browA: 1, browY: .02, smile: .4, mw: .15 },                                                     // old salt, content
    laugh: { squint: 1, browA: 1, browY: .1, browTilt: -.25, smile: 1, mopen: 1, teeth: 1, tongue: 1, mw: .27 },
  },
};

// ═══ GUARD ═════════════════════════════════════════════════════════════════════════════════════════════════════════
// Soldier on guard: very tall black shako with a gold plate, red plume and chin strap, red tunic with white cross belts and a brass buckle, navy trousers; white gloves, polished boots.
const TUNIC = '#b5243a', TUNICD = '#7c1626', TNAVY = '#1e2742', SHAKO = '#1b1b22', BELTW = '#f4f2ea', PLUME = '#d8303c';
function shakoDeco(c, A) {
  const F = hatFrame(A, GUARD.hat, c), { R, o, e1 } = F, sd = Math.sign(A.Hd.l2[0] * F.mj[0] + A.Hd.l2[1] * F.mj[1]) || 1;
  c.save(); F.crown(); c.clip(); F.crown(); c.fillStyle = F.shade(o.e0 + o.h * .5, 1, .25); c.fill();
  const [hx, hy] = F.P(-sd * .5, o.e0 + o.h * .55); c.beginPath(); c.ellipse(hx, hy, R * .07, R * .42, F.ang, 0, TAU); c.fillStyle = 'rgba(255,255,255,.13)'; c.fill(); c.restore();
  F.arc(e1 - .05, 1.0); c.lineWidth = R * .04; c.strokeStyle = GOLD6; c.stroke();                                              // gold top band
  const [px, py] = F.P(0, e1 + .38), plume = () => furPath(c, px, py, R * .2, R * .46, F.ang, 12, .14, 9, .5);                // red plume on top
  merged(c, [plume], PLUME, F.lw); c.save(); plume(); c.clip(); c.strokeStyle = 'rgba(120,10,20,.55)'; c.lineWidth = R * .03; for (const d of [-.08, .06]) { const [ax, ay] = F.P(d, e1 + .1), [bx, by] = F.P(d * 1.4, e1 + .7); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); } c.restore();
  { const [bx, by] = F.P(0, e1 + .02); c.beginPath(); c.ellipse(bx, by, R * .14, R * .07, F.ang, 0, TAU); c.fillStyle = GOLD6; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke(); }
  if (F.vis < .02) return;
  c.save(); c.globalAlpha *= F.vis;
  visor(c, F, '#0f0f14', .55, .08);
  const [x, y] = hatFront(F, o.e0 + .5); c.translate(x, y); c.rotate(F.ang); c.scale(F.kx, 1); const s = R * .26;                  // gold star plate
  c.beginPath(); for (let i = 0; i < 16; i++) { const a = -HP + i / 16 * TAU, r = i % 2 ? s * .62 : s; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = GOLD6; c.fill(); c.lineWidth = A.Hd.wOut * .6; c.strokeStyle = OUT; c.stroke();
  c.beginPath(); c.arc(0, 0, s * .36, 0, TAU); c.fillStyle = TUNIC; c.fill(); c.lineWidth = s * .08; c.strokeStyle = GOLD6D; c.stroke(); c.restore();
  // brass chin strap under the chin (moves with the face)
  c.save(); c.globalAlpha *= F.vis; const fx = A.Hd.fx * .2; poly(c, [[-.92, .32], [-.82, -.4], [-.45, -.86], [0, -.96], [.45, -.86], [.82, -.4], [.92, .32]].map(([x, y]) => A.Hd.P(x * (1 - .3 * Math.abs(A.Hd.fx)) + fx, y)));
  c.lineWidth = R * .09; c.strokeStyle = OUT; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); c.lineWidth = R * .05; c.strokeStyle = GOLD6; c.stroke(); c.restore();
}
export const GUARD = {
  name: 'guard', base: TUNIC, hairCol: null, brow: '#4a2a19', browMin: 1, mouthY: -.5,
  G: { TL: .6, BW: .17, th: .39, sh: .39, ua: .32, fa: .31, shW: .12, shDrop: .13, hipW: .07, foot: .088, handL: .13, handW: .086, cuffL: .05 }, bodyW: 1.12, top: .9, flare: .96,
  hat: { e0: .64, h: 1.1, r0: .84, r1: .94, col: SHAKO, colD: '#0b0b0f', colL: '#3c3c4a', tilt: .03, k: .2, deco: shakoDeco },
  hair(Hd) { Hd.side(-1, -.25, .6, .18, '#5a3420'); Hd.side(1, -.25, .6, .18, '#5a3420'); nape(Hd, '#5a3420', -.3, { colL: '#8a5a38' }); },
  costume(B) {
    const c = B.c;
    B.band(0, .22, TNAVY); B.vline(0, 0, .21, .012, 'rgba(0,0,0,.5)'); for (const sg of [-1, 1]) B.vline(sg * 1.45, 0, .21, .02, TUNIC);   // trousers with a red stripe
    B.band(.2, 1, TUNIC); B.hline(.205, .014, BELTW); B.vline(Math.PI, .22, .85, .007, 'rgba(60,8,18,.5)');                   // tunic with white piping
    for (const v of [.42, .52, .62, .72]) button(B, 0, v, .016, GOLD6, GOLD6D);
    for (const [p0, p1] of [[-.75, .55], [.75, -.55]]) { const W = .1;                                                         // white cross belts, front and back
      B.poly([[p0 - W, 1], [p0 + W, 1], [p1 + W, .32], [p1 - W, .32]], BELTW, 'rgba(40,40,60,.7)', .006);
      B.poly([[Math.PI + p0 - W, 1], [Math.PI + p0 + W, 1], [Math.PI + p1 + W, .32], [Math.PI + p1 - W, .32]], BELTW, 'rgba(40,40,60,.7)', .006); }
    B.band(.27, .34, BELTW); B.hline(.27, .006, 'rgba(40,40,60,.7)'); B.hline(.34, .006, 'rgba(40,40,60,.7)');               // white belt with a brass buckle
    B.spot(0, .305, c => { c.fillStyle = BRASS; c.fillRect(-.04, -.028, .08, .056); c.lineWidth = .007; c.strokeStyle = BRASSD; c.strokeRect(-.04, -.028, .08, .056); c.fillStyle = 'rgba(255,255,230,.6)'; c.fillRect(-.03, .01, .03, .008); });
    B.band(.9, 1, TNAVY); B.hline(.9, .012, GOLD6);                                                                            // high navy collar with gold trim
    for (const sg of [-1, 1]) B.spot(sg * 1.35, .92, c => { c.fillStyle = TNAVY; c.fillRect(-.06, -.025, .12, .045); c.lineWidth = .006; c.strokeStyle = BELTW; c.strokeRect(-.06, -.025, .12, .045); });   // shoulder straps
  },
  hand: ['#f6f3ec'], glove: { col: '#f6f3ec', cuff: '#dcd6ca', flare: .45 }, boot: { col: '#141318', sole: '#08070a', lace: null },
  EX: {
    calm: { open: .72, browA: 1, smile: 0, mw: .1 },                                                                               // at attention, straight face
    smile: { open: .7, browA: 1, browY: .05, smile: .55, mw: .13 },                                                                // trying not to smile
    worry: { wide: .9, cross: .2, browA: 1, browY: .1, browTilt: -.7, smile: -.6, mw: .11, sweat: 1 },
  },
};

export const CAST = { hero: HERO, old: OLD, fireman: FIREMAN, engineer: ENGINEER, showman: SHOWMAN, tycoon: TYCOON, stoker: STOKER, mayor: MAYOR, aviator: AVIATOR, nurse: NURSE, captain: CAPTAIN, guard: GUARD };
export default CAST;
