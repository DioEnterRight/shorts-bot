// Outrichguy (ORG) | PRIVATE | One authorized user only. No resale, sharing, redistribution or public disclosure. See LICENSE.txt. Third-party rights reserved.
// props/newspaper.js: a NEWSPAPER sheet with a printed front page and a different back page (generic, period look: big masthead, headline, halftone photo, columns, ads).
// One sheet .6 × .84 m by default (a broadsheet scaled to read next to the big puppet heads), front page on local +Z, back page on −Z.
// Everything printed is drawn here (no image files): the page layouts are canvas density maps (black and red ink), the shader prints them on newspaper paper
// (fibres, yellowed edges, two fold lines, the back page showing through, sharp ink edges at any zoom, a 45° halftone screen in the photo, worn type).
// Units: metres. Local frame: centre of the sheet at the origin, x right, y up, front page facing +z (lay it on a table with group.rotation.x = −π/2).
//   const NP = await build(ctx, { w = .6, lang = 'en', masthead, headline, deck, date, caption, photo = true, accent = '#bd2a2c', back: { headline, ads }, seed = 7, bend = 0, parent })
//     lang      'en' | 'de' | 'fr' | 'es': default masthead, headline, deck and the body words (any text option overrides it)
//     masthead  paper name (default en 'THE MORNING POST'), headline (default 'EXTRA'), deck = line under the headline, date = date line, caption = photo caption
//     photo     true = a halftone landscape with a train (default), false = no photo (more columns), or draw(c, w, h): your own picture on a black canvas, white = dark ink
//               (tone; the shader screens it); accent = red ink colour of the kicker band and the headline rules (null = black only)
//     back      { headline: 'MARKETS AND WEATHER', ads: ['COFFEE', 'BOOTS', 'LAMPS', 'TICKETS'] } texts of the back page (classifieds, weather box, ad boxes)
//   → { group, mesh, dims: { w, h }, set({ bend }), setBend(k), hands: { L, R }, handsAt(), U, layout }
//     bend 0 = flat sheet (on a table), 1 = held in the hands: a gentle arc toward the viewer, the top edge drooping ~6°, fold ridges, small waves.
//     hands = grip anchors on the left and right edge, 4 cm above the centre (they follow the bend); handsAt() → world points.
// Light: any state; the paper is matte, the red ink stays saturated, the paper desaturates in coloured light. Demo: ?m=props/newspaper (on the station desk, see demo below).
// Example: const NP = await build(ctx, { headline: 'LINE OPENS' }); NP.group.rotation.x = -Math.PI / 2; NP.group.position.set(x, deskY + .002, z);
// Deterministic (seeded), no Math.random or Date.
import * as THREE from 'three';
import * as LT from '../kit/letter.js';

const { sin, exp, max, min } = Math;
// page in layout units (the canvas is drawn at 1.5 × this); page uv has v UP
const UNITS = [1000, 1400], PX = 1.5;
export const COLORS = { paper: '#e8e1cc', edge: '#d6c49c', ink: '#1c1a18', red: '#bd2a2c' };
const LANG = {
  en: { masthead: 'THE MORNING POST', headline: 'EXTRA', deck: 'SPECIAL EDITION · FULL REPORT ON PAGE TWO', date: 'MONDAY, JANUARY 9', caption: 'The new line in the mountains, seen from the valley.',
    price: 'TWO CENTS', back: 'MARKETS AND WEATHER', ads: ['COFFEE', 'BOOTS', 'LAMPS', 'TICKETS'], words: 'the line town river bridge winter snow station train council market harvest weather mountain valley road news report letter school railway engine crew morning evening price season company tunnel steel water bread coal wood hill street people work week year mail post office new old first last great small north south east west and of to in at on with from for by over under after before was were is will has had said'.split(' ') },
  de: { masthead: 'DIE MORGENPOST', headline: 'EXTRABLATT', deck: 'SONDERAUSGABE · BERICHT AUF SEITE ZWEI', date: 'MONTAG, 9. JANUAR', caption: 'Die neue Bahn in den Bergen, vom Tal aus gesehen.',
    price: 'ZWEI PFENNIG', back: 'MARKT UND WETTER', ads: ['KAFFEE', 'STIEFEL', 'LAMPEN', 'FAHRKARTEN'], words: 'die der das Bahn Stadt Fluss Brücke Winter Schnee Bahnhof Zug Rat Markt Ernte Wetter Berg Tal Straße Bericht Brief Schule Eisenbahn Lokomotive Morgen Abend Preis Tunnel Stahl Wasser Brot Kohle Holz Post neue alte erste große kleine und von zu in auf mit nach vor war ist wird hat'.split(' ') },
  fr: { masthead: 'LE COURRIER DU MATIN', headline: 'ÉDITION SPÉCIALE', deck: 'TOUT LE RÉCIT EN PAGE DEUX', date: 'LUNDI 9 JANVIER', caption: 'La nouvelle ligne dans la montagne, vue de la vallée.',
    price: 'DIX CENTIMES', back: 'MARCHÉS ET MÉTÉO', ads: ['CAFÉ', 'BOTTES', 'LAMPES', 'BILLETS'], words: 'la le les ligne ville rivière pont hiver neige gare train conseil marché récolte temps montagne vallée route nouvelles lettre école chemin fer machine matin soir prix tunnel acier eau pain charbon bois poste nouvelle ancienne première grande petite et de à en sur avec après avant était est sera'.split(' ') },
  es: { masthead: 'EL CORREO DE LA MAÑANA', headline: 'EDICIÓN EXTRA', deck: 'EL INFORME COMPLETO EN LA PÁGINA DOS', date: 'LUNES 9 DE ENERO', caption: 'La nueva línea en la montaña, vista desde el valle.',
    price: 'DOS CÉNTIMOS', back: 'MERCADOS Y TIEMPO', ads: ['CAFÉ', 'BOTAS', 'LÁMPARAS', 'BILLETES'], words: 'la el los línea ciudad río puente invierno nieve estación tren consejo mercado cosecha tiempo montaña valle camino noticias carta escuela ferrocarril máquina mañana tarde precio túnel acero agua pan carbón madera correo nueva vieja primera gran pequeña y de a en sobre con tras antes era es será'.split(' ') },
};

// ── page layouts (canvas density maps: r = black ink, g = red ink) ─────────────────────────────────────────────────────
const SERIF = 'Georgia', HEAD = LT.F.head;
function fitText(c, text, x, y, maxW, font, size, { align = 'center', sx = 1 } = {}) {
  c.font = `${font.replace('$', size)}`; let w = c.measureText(text).width * sx, k = 1; if (w > maxW) k = maxW / w;
  c.save(); c.translate(x, y); c.scale(sx * k, 1); c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(text, 0, 0); c.restore();
}
function rule(c, x0, x1, y, lw) { c.fillRect(x0, y - lw / 2, x1 - x0, lw); }
// column of body text: justified-looking lines of seeded words, a bold subhead now and then, a small indent at each paragraph
function column(c, R, words, x, y0, w, y1, { size = 11.5, lead = 14.2, heads = true } = {}) {
  let y = y0 + size, para = 0;
  while (y < y1) {
    if (heads && para > 2 && R() < .16 && y < y1 - 60) { c.font = `700 ${size * 1.25}px ${SERIF}`; c.textAlign = 'center';
      const hw = []; for (let k = 0; k < 2 + Math.floor(R() * 2); k++) hw.push(words[Math.floor(R() * words.length)].toUpperCase());
      c.fillText(hw.join(' '), x + w / 2, y + 4, w); y += lead * 1.7; para = 0; continue; }
    c.font = `400 ${size}px ${SERIF}`; c.textAlign = 'left';
    const indent = para === 0 ? 12 : 0, end = R() < .12 ? .35 + R() * .5 : 1; let line = '', lw = 0;
    while (true) { const wd = words[Math.floor(R() * words.length)], tw = c.measureText(line ? ' ' + wd : wd).width; if (lw + tw > (w - indent) * end) break; line += (line ? ' ' : '') + wd; lw += tw; }
    // spread the words over the full width (justified) unless it is the last line of a paragraph
    if (end === 1) { const parts = line.split(' '), sp = parts.length > 1 ? (w - indent - c.measureText(parts.join('')).width) / (parts.length - 1) : 0; let xx = x + indent;
      for (const p of parts) { c.fillText(p, xx, y); xx += c.measureText(p).width + sp; } } else c.fillText(line, x + indent, y);
    para = end === 1 ? para + 1 : 0; y += lead;
  }
}
// default photo: a winter valley with mountains, a forest band, a railway and a locomotive (tone = white on black: white = dark ink)
function defaultPhoto(c, w, h, R) {
  const g = c.createLinearGradient(0, 0, 0, h * .55); g.addColorStop(0, 'rgb(70,70,70)'); g.addColorStop(1, 'rgb(22,22,22)'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  const ridge = (base, amp, col, n, seed) => { c.beginPath(); c.moveTo(0, h); for (let i = 0; i <= n; i++) { const x = i / n * w, y = base - amp * (.5 + .5 * sin(i * 1.7 + seed) * sin(i * .63 + seed * 2.1)) - amp * .35 * R(); c.lineTo(x, y); } c.lineTo(w, h); c.closePath(); c.fillStyle = col; c.fill(); };
  ridge(h * .42, h * .3, 'rgb(118,118,118)', 9, 1.3); ridge(h * .5, h * .18, 'rgb(150,150,150)', 14, 4.1);
  // snow fields on the far slopes
  c.fillStyle = 'rgb(40,40,40)'; for (let i = 0; i < 7; i++) { const x = R() * w, y = h * (.32 + R() * .14); c.beginPath(); c.ellipse(x, y, w * (.04 + R() * .05), h * .02, -.3, 0, 7); c.fill(); }
  // forest band and snow ground
  c.fillStyle = 'rgb(205,205,205)'; for (let i = 0; i < 70; i++) { const x = R() * w, s = h * (.04 + R() * .05), y = h * (.6 + R() * .04); c.beginPath(); c.moveTo(x, y - s); c.lineTo(x + s * .35, y); c.lineTo(x - s * .35, y); c.closePath(); c.fill(); }
  c.fillStyle = 'rgb(18,18,18)'; c.fillRect(0, h * .63, w, h * .37);
  c.fillStyle = 'rgb(90,90,90)'; c.fillRect(0, h * .78, w, h * .012);
}
function photoLines(c, w, h) {
  // the locomotive and the rails as solid line art (r channel)
  LT.loco(c, w * .22, h * .78, w * .42, { ink: '#ffffff', body: '#ffffff', paper: '#000000', lw: .03, smoke: false });
  c.fillStyle = '#ffffff'; c.fillRect(0, h * .78 - 1, w, 3);
  c.fillStyle = 'rgba(255,255,255,.55)'; for (const [px, py, pr] of [[.56, -.9, .06], [.5, -1.0, .08], [.4, -1.08, .1], [.27, -1.12, .12]]) { c.beginPath(); c.arc(w * .22 + px * w * .42, h * .78 + py * w * .42, pr * w * .42, 0, 7); c.fill(); }
}
function pageFront(T, R, accent, hasPhoto) {
  const W = UNITS[0], cvK = LT.canvas(W * PX, UNITS[1] * PX), cvR = LT.canvas(W * PX, UNITS[1] * PX), k = cvK.getContext('2d'), r = cvR.getContext('2d');
  for (const c of [k, r]) { c.fillStyle = '#000'; c.fillRect(0, 0, cvK.width, cvK.height); c.scale(PX, PX); c.fillStyle = '#fff'; }
  const M = 46, X1 = W - M, red = accent ? r : k, L = { pic: null };
  // ears and masthead
  k.lineWidth = 2; k.strokeStyle = '#fff'; k.strokeRect(M, 44, 128, 92); k.strokeRect(X1 - 128, 44, 128, 92);
  k.font = `700 15px ${SERIF}`; k.textAlign = 'center'; k.fillText('WEATHER', M + 64, 72); k.fillText('FAIR, COLD', M + 64, 96); k.font = `400 12px ${SERIF}`; k.fillText('light snow tonight', M + 64, 118);
  k.font = `700 15px ${SERIF}`; k.fillText('LATE', X1 - 64, 72); k.fillText('EDITION', X1 - 64, 96); k.font = `400 12px ${SERIF}`; k.fillText(T.price.toLowerCase(), X1 - 64, 118);
  fitText(k, T.masthead, W / 2, 132, W - 2 * M - 300, `900 $px ${SERIF}`, 96, { sx: .92 });
  rule(k, M, X1, 152, 4); rule(k, M, X1, 160, 1.4);
  k.font = `400 14px ${SERIF}`; k.textAlign = 'left'; k.fillText('VOL. XII · No. 214', M, 178); k.textAlign = 'center'; k.fillText(T.date, W / 2, 178); k.textAlign = 'right'; k.fillText(T.price, X1, 178);
  rule(k, M, X1, 188, 1.4);
  // kicker band (red ink) and headline
  red.fillRect(M, 198, X1 - M, 30);
  // kicker text knocked out of the band (the paper shows through)
  red.save(); red.globalCompositeOperation = 'destination-out'; red.font = `700 17px ${SERIF}`; red.textAlign = 'center'; red.fillText(T.deck, W / 2, 219, X1 - M - 40); red.restore();
  fitText(k, T.headline, W / 2, 352, X1 - M - 20, `900 $px ${HEAD}`, 130, { sx: .86 });
  rule(k, M, X1, 374, 1.4); rule(red, M, X1, 380, 3);
  // columns: 5 columns, the photo spans 3 of them under the headline
  const NC = 5, G = 16, CW = (X1 - M - G * (NC - 1)) / NC, top = 396, bot = UNITS[1] - 50, colX = i => M + i * (CW + G);
  // column rules (under the photo only below it)
  const ruleTop = i => hasPhoto && (i === 2 || i === 3) ? top + 4 + (3 * CW + 2 * G) * .62 + 96 : top;
  for (let i = 1; i < NC; i++) k.fillRect(colX(i) - G / 2 - .5, ruleTop(i), 1, bot - ruleTop(i));
  if (hasPhoto) {
    const px0 = colX(1), pw = 3 * CW + 2 * G, ph = pw * .62, py0 = top + 4;
    k.strokeRect(px0 - 1, py0 - 1, pw + 2, ph + 2);
    k.font = `italic 400 13px ${SERIF}`; k.textAlign = 'center'; k.fillText(T.caption, px0 + pw / 2, py0 + ph + 20, pw);
    rule(k, px0, px0 + pw, py0 + ph + 32, 1);
    L.pic = [px0 / W, 1 - (py0 + ph) / UNITS[1], pw / W, ph / UNITS[1]];
    // the photo columns continue under it; a second (smaller) headline over columns 2-4
    fitText(k, T.sub, px0 + pw / 2, py0 + ph + 72, pw, `700 $px ${SERIF}`, 30, { sx: .95 });
    rule(k, px0 + pw * .3, px0 + pw * .7, py0 + ph + 86, 1);
    for (let i = 1; i < 4; i++) column(k, R, T.words, colX(i), py0 + ph + 96, CW, bot);
    column(k, R, T.words, colX(0), top, CW, bot); column(k, R, T.words, colX(4), top, CW, bot);
  } else for (let i = 0; i < NC; i++) column(k, R, T.words, colX(i), top, CW, bot);
  rule(k, M, X1, UNITS[1] - 36, 1.4);
  return { cvK, cvR, L };
}
function pageBack(T, R, accent) {
  const W = UNITS[0], cvK = LT.canvas(W * PX, UNITS[1] * PX), cvR = LT.canvas(W * PX, UNITS[1] * PX), k = cvK.getContext('2d'), r = cvR.getContext('2d');
  for (const c of [k, r]) { c.fillStyle = '#000'; c.fillRect(0, 0, cvK.width, cvK.height); c.scale(PX, PX); c.fillStyle = '#fff'; }
  const M = 46, X1 = W - M, red = accent ? r : k;
  k.font = `400 14px ${SERIF}`; k.textAlign = 'left'; k.fillText('2', M, 70); k.textAlign = 'center'; k.fillText(T.masthead + ' · ' + T.date, W / 2, 70); k.textAlign = 'right'; k.fillText('2', X1, 70);
  rule(k, M, X1, 82, 2.5);
  fitText(k, T.back, W / 2, 150, X1 - M, `900 $px ${HEAD}`, 64, { sx: .9 });
  rule(red, M, X1, 170, 3);
  // left: weather table and market prices; right: ad boxes; bottom: classifieds in 6 narrow columns
  const top = 190, mid = 760, NCa = 2, CW = 280;
  k.lineWidth = 2; k.strokeStyle = '#fff'; k.strokeRect(M, top, CW, 250); k.font = `700 20px ${SERIF}`; k.textAlign = 'center'; k.fillText('WEATHER', M + CW / 2, top + 30); rule(k, M + 20, M + CW - 20, top + 42, 1);
  k.font = `400 15px ${SERIF}`; for (let i = 0; i < 8; i++) { const y = top + 70 + i * 22; k.textAlign = 'left'; k.fillText(T.words[(i * 7 + 3) % T.words.length].toUpperCase(), M + 18, y); k.textAlign = 'right'; k.fillText(`${(-12 + Math.floor(R() * 20))}°`, M + CW - 18, y); }
  k.strokeRect(M, top + 270, CW, mid - top - 270); k.font = `700 20px ${SERIF}`; k.textAlign = 'center'; k.fillText('PRICES', M + CW / 2, top + 300); rule(k, M + 20, M + CW - 20, top + 312, 1);
  k.font = `400 14px ${SERIF}`; for (let y = top + 336; y < mid - 14; y += 20) { k.textAlign = 'left'; k.fillText(T.words[Math.floor(R() * T.words.length)], M + 18, y); k.textAlign = 'right'; k.fillText((R() * 9 + 1).toFixed(2), M + CW - 18, y); }
  const ax = M + CW + 20, aw = X1 - ax, ads = T.ads, ah = (mid - top - 20 * (NCa - 1)) / NCa;
  for (let i = 0; i < 4; i++) { const cx = ax + (i % 2) * (aw / 2 + 10), cy = top + Math.floor(i / 2) * (ah + 20), w = aw / 2 - 10;
    k.lineWidth = 4; k.strokeRect(cx, cy, w, ah); k.lineWidth = 1.5; k.strokeRect(cx + 9, cy + 9, w - 18, ah - 18);
    fitText(i % 3 === 0 && accent ? r : k, ads[i % ads.length], cx + w / 2, cy + ah * .42, w - 50, `900 $px ${HEAD}`, 56, { sx: .9 });
    k.font = `italic 400 16px ${SERIF}`; k.textAlign = 'center'; k.fillText('of the finest quality', cx + w / 2, cy + ah * .58, w - 40);
    rule(k, cx + w * .25, cx + w * .75, cy + ah * .64, 1); column(k, R, T.words, cx + 26, cy + ah * .67, w - 52, cy + ah - 22, { size: 11, lead: 13.5, heads: false }); }
  rule(k, M, X1, mid + 16, 2.5); k.font = `700 22px ${SERIF}`; k.textAlign = 'center'; k.fillText('CLASSIFIED', W / 2, mid + 46); rule(k, M, X1, mid + 58, 1);
  const NC = 6, G = 12, cw = (X1 - M - G * (NC - 1)) / NC;
  for (let i = 0; i < NC; i++) { const x = M + i * (cw + G); if (i) k.fillRect(x - G / 2 - .5, mid + 70, 1, UNITS[1] - 50 - mid - 70); column(k, R, T.words, x, mid + 70, cw, UNITS[1] - 50, { size: 10, lead: 12.4 }); }
  rule(k, M, X1, UNITS[1] - 36, 1.4);
  return { cvK, cvR };
}
// packs the black and red layers into one texture (r = black, g = red), no colour space (the shader reads densities)
function packTex(cvK, cvR, aniso = 8) {
  const w = cvK.width, h = cvK.height, out = LT.canvas(w, h), o = out.getContext('2d'), a = cvK.getContext('2d').getImageData(0, 0, w, h).data, b = cvR.getContext('2d').getImageData(0, 0, w, h).data, d = o.createImageData(w, h);
  for (let i = 0; i < a.length; i += 4) { d.data[i] = a[i]; d.data[i + 1] = b[i]; d.data[i + 2] = 0; d.data[i + 3] = 255; }
  o.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(out); t.colorSpace = THREE.NoColorSpace; t.anisotropy = aniso; t.generateMipmaps = true; return t;
}

// ── print shader (paper, ink, halftone screen of the photo, show-through of the other side) ───────────────────────────────
const PRINT_GLSL = /* glsl */`
uniform sampler2D tPage, tBack, tPic;
uniform vec2 uPage, uPageTex, uBackTex, uPicTex;
uniform vec4 uPic;
uniform float uPicAsp, uCells, uTone, uShow, uWear, uHasPic, uAlb, uLitSat, uBump;
uniform vec3 cPaper, cPaperEdge, cInk, cRed;
float hp_h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float hp_n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hp_h(i), hp_h(i + vec2(1., 0.)), f.x), mix(hp_h(i + vec2(0., 1.)), hp_h(i + vec2(1., 1.)), f.x), f.y); }
float hp_f(vec2 p) { return hp_n(p) * .5 + hp_n(p * 2.13 + 9.1) * .3 + hp_n(p * 4.37 + 3.7) * .2; }
float hp_aa(float x) { float w = max(fwidth(x), 1e-4) * .7; return clamp(x / (2. * w) + .5, 0., 1.); }
// ink density → coverage: a sharp threshold when magnified (smooth edge from fwidth), the average when minified (mipmap)
float hp_cov(float d, vec2 tc) { float px = length(fwidth(tc)); return mix(hp_aa(d - .5), d, smoothstep(.75, 1.75, px)); }
// halftone screen: 0 in the cell centre, 1 in the corners
float hp_screen(vec2 p, float a) { float c = cos(a), s = sin(a); vec2 r = vec2(c * p.x - s * p.y, s * p.x + c * p.y); return .5 - .25 * (cos(6.2831853 * r.x) + cos(6.2831853 * r.y)); }
// newsprint in page uv (v up): fibres, mottling, yellowed edge, a horizontal and a vertical fold in the middle
vec3 hp_paper(vec2 pu) {
  vec2 m = pu * uPage;
  float fib = hp_n(m * vec2(1500., 420.)) * .55 + hp_n(m * vec2(420., 1500.) + 7.) * .45, mot = hp_f(m * 8.);
  vec3 c = cPaper * (.955 + .07 * mot + .03 * (fib - .5));
  float e = min(min(pu.x, 1. - pu.x) * uPage.x, min(pu.y, 1. - pu.y) * uPage.y);
  c = mix(c, cPaperEdge, (1. - smoothstep(0., .04, e + (hp_f(m * 30.) - .5) * .018)) * .65);
  float fh = (pu.y - .5) * uPage.y, fv = (pu.x - .5) * uPage.x;
  c *= 1. - .075 * exp(-fh * fh / 3e-6) + .03 * exp(-(fh - .004) * (fh - .004) / 1.6e-5);
  c *= 1. - .05 * exp(-fv * fv / 2.5e-6) + .02 * exp(-(fv + .0035) * (fv + .0035) / 1.2e-5);
  return c;
}
// photo in picture uv q (v up): r = solid line art, g = tone through the 45° screen (the screen turns into the average when small: no moire)
float hp_photo(vec2 q) {
  vec4 f = texture2D(tPic, q); vec2 cell = q * vec2(uCells, uCells * uPicAsp); float tone = f.g * uTone;
  float td = mix(hp_aa(tone - hp_screen(cell, .7854)), tone, smoothstep(.22, .5, length(fwidth(cell))));
  return max(hp_cov(f.r, q * uPicTex), td);
}
// ink: full black (covers 98.5 %), wear = small white specks in the type (metal type), not grey
vec3 hp_ink(vec3 paper, float blk, float red, vec2 pu) {
  vec2 m = pu * uPage;
  float w = 1. - uWear * (smoothstep(.55, .95, hp_n(m * 2400.)) * .6 + smoothstep(.45, .9, hp_f(m * 160. + 4.)) * .4);
  vec3 c = mix(paper, cRed, clamp(red, 0., 1.) * .95 * w);
  return mix(c, cInk, clamp(blk, 0., 1.) * .985 * w);
}
float hp_relief(vec2 pu) {
  vec2 m = pu * uPage; float fh = (pu.y - .5) * uPage.y, fv = (pu.x - .5) * uPage.x;
  return .00045 * (hp_f(m * 34.) - .5) + .00018 * (hp_n(m * 160.) - .5) + .0009 * exp(-fh * fh / 6e-6) + .0006 * exp(-fv * fv / 5e-6);
}
vec3 hp_bump(vec3 sp, vec3 sn, vec2 dh, float fd) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp)), r1 = cross(sy, sn), r2 = cross(sn, sx);
  float det = dot(sx, r1) * fd; return normalize(abs(det) * sn - sign(det) * (dh.x * r1 + dh.y * r2));
}
vec3 hp_sheet(vec2 pu, bool front) {
  vec3 paper = hp_paper(pu);
  if (front) {
    paper *= 1. - texture2D(tBack, vec2(1. - pu.x, pu.y)).r * uShow;
    vec4 t = texture2D(tPage, pu); float blk = hp_cov(t.r, pu * uPageTex), red = hp_cov(t.g, pu * uPageTex);
    vec2 q = (pu - uPic.xy) / uPic.zw;
    if (uHasPic > .5 && q.x >= 0. && q.x <= 1. && q.y >= 0. && q.y <= 1.) blk = max(blk, hp_photo(q));
    return hp_ink(paper, blk, red, pu);
  }
  vec2 bu = vec2(1. - pu.x, pu.y);
  paper *= 1. - texture2D(tPage, pu).r * uShow;
  vec4 t = texture2D(tBack, bu); return hp_ink(paper, hp_cov(t.r, bu * uBackTex), hp_cov(t.g, bu * uBackTex), pu);
}`;

// ── geometry and bend ─────────────────────────────────────────────────────────────────────────────────────────────────
// vertex offset (x, y in m from the centre) for bend k: arc toward the viewer, drooping top edge, fold ridges, small waves, curled corners
function bendAt(x, y, w, h, k) {
  const X = 2 * x / w, Y = 2 * y / h, top = max(0, Y - .15), bot = max(0, -Y - .35);
  const z = k * (.026 * (1 - X * X) + .055 * top * top + .012 * bot * bot + .0035 * sin(X * 5.1 + Y * 2.3 + .7) * (.5 + .5 * Y)
    + .0045 * exp(-(y * y) / 4e-5) * (1 - .4 * X * X) + .0032 * exp(-(x * x) / 2.5e-5) + .006 * max(0, X * X * Y * Y - .45));
  return [x, y - k * .018 * top * top, z];
}

export async function build(ctx, o = {}) {
  await LT.ready();
  const T0 = LANG[o.lang] || LANG.en, seed = o.seed ?? 7;
  const T = { ...T0, masthead: o.masthead ?? T0.masthead, headline: o.headline ?? T0.headline, deck: o.deck ?? T0.deck, date: o.date ?? T0.date, caption: o.caption ?? T0.caption,
    sub: o.sub ?? T0.words.slice(0, 40).filter(w => w.length > 4).slice(seed % 5, seed % 5 + 3).join(' ').toUpperCase(),
    back: o.back?.headline ?? T0.back, ads: o.back?.ads ?? T0.ads, words: o.words ?? T0.words };
  const accent = o.accent === undefined ? COLORS.red : o.accent, hasPhoto = o.photo !== false;
  const F = pageFront(T, LT.rng(seed), accent, hasPhoto), B = pageBack(T, LT.rng(seed + 11), accent);
  const w = o.w || .6, h = w * UNITS[1] / UNITS[0];
  // photo: tone (g) and line art (r) canvases
  let picTex = null;
  if (hasPhoto) { const pw = 768, ph = Math.round(pw * F.L.pic[3] * UNITS[1] / (F.L.pic[2] * UNITS[0])), cvT = LT.canvas(pw, ph), cvL = LT.canvas(pw, ph), t = cvT.getContext('2d'), l = cvL.getContext('2d');
    l.fillStyle = '#000'; l.fillRect(0, 0, pw, ph);
    if (typeof o.photo === 'function') { t.fillStyle = '#000'; t.fillRect(0, 0, pw, ph); o.photo(t, pw, ph); } else { defaultPhoto(t, pw, ph, LT.rng(seed + 3)); photoLines(l, pw, ph); }
    picTex = packTex(cvL, cvT); }
  const front = packTex(F.cvK, F.cvR), back = packTex(B.cvK, B.cvR), C = c => new THREE.Color(c);
  const pic = F.L.pic || [0, 0, 1e-3, 1e-3];
  const U = { tPage: { value: front }, tBack: { value: back }, tPic: { value: picTex || front }, uPage: { value: new THREE.Vector2(w, h) },
    uPageTex: { value: new THREE.Vector2(F.cvK.width, F.cvK.height) }, uBackTex: { value: new THREE.Vector2(B.cvK.width, B.cvK.height) }, uPicTex: { value: new THREE.Vector2(768, 768 * pic[3] * h / (pic[2] * w)) },
    uPic: { value: new THREE.Vector4(...pic) }, uPicAsp: { value: pic[3] * h / (pic[2] * w) }, uCells: { value: o.cells ?? 92 }, uTone: { value: o.tone ?? 1 }, uShow: { value: o.show ?? .055 }, uWear: { value: o.wear ?? .16 },
    uHasPic: { value: hasPhoto ? 1 : 0 }, uAlb: { value: o.alb ?? .92 }, uLitSat: { value: o.litSat ?? .18 }, uBump: { value: o.bump ?? 1 },
    cPaper: { value: C(o.paper || COLORS.paper) }, cPaperEdge: { value: C(o.edge || COLORS.edge) }, cInk: { value: C(o.ink || COLORS.ink) }, cRed: { value: C(accent || COLORS.red) } };
  const mat = new THREE.MeshStandardMaterial({ roughness: .9, metalness: 0, side: THREE.DoubleSide, envMapIntensity: .9 });
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPU;').replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvPU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPU;\n' + PRINT_GLSL)
      .replace('#include <map_fragment>', 'vec3 hpCol = hp_sheet(vPU, gl_FrontFacing);\n\tfloat hpMx = max(hpCol.r, max(hpCol.g, hpCol.b)), hpSat = (hpMx - min(hpCol.r, min(hpCol.g, hpCol.b))) / max(hpMx, 1e-3);\n\tdiffuseColor.rgb = mix(vec3(dot(hpCol, vec3(.2126, .7152, .0722))), hpCol, mix(uLitSat, 1., smoothstep(.22, .45, hpSat))) * uAlb;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n\t{ float hpH = hp_relief(vPU) * uBump * 1400.; normal = hp_bump(-vViewPosition, normal, vec2(dFdx(hpH), dFdy(hpH)), faceDirection); }');
  };
  mat.customProgramCacheKey = () => 'newspaper_print';
  const geo = new THREE.PlaneGeometry(w, h, 48, 67); geo.userData.base = Float32Array.from(geo.attributes.position.array);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'newspaper';
  const group = new THREE.Group(); group.name = 'newspaper'; group.add(mesh); (o.parent || ctx.scene).add(group);
  // grip anchors on the edges (4 cm above the centre)
  const hands = { L: new THREE.Object3D(), R: new THREE.Object3D() }; group.add(hands.L, hands.R);
  function setBend(k) {
    const b = geo.userData.base, p = geo.attributes.position.array;
    for (let i = 0; i < b.length; i += 3) { const r = bendAt(b[i], b[i + 1], w, h, k); p[i] = r[0]; p[i + 1] = r[1]; p[i + 2] = r[2]; }
    geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    hands.L.position.set(...bendAt(-w / 2, .04, w, h, k)); hands.R.position.set(...bendAt(w / 2, .04, w, h, k));
  }
  const handsAt = () => { group.updateMatrixWorld(true); return { L: hands.L.getWorldPosition(new THREE.Vector3()), R: hands.R.getWorldPosition(new THREE.Vector3()) }; };
  setBend(o.bend ?? 0);
  return { group, mesh, U, dims: { w, h }, layout: { units: UNITS, pic: F.L.pic }, hands, handsAt, setBend, set(q = {}) { if (q.bend !== undefined) setBend(q.bend); } };
}

// ── DEMO: on the station desk (props/coffee_pot.js deskScene) with the coffee pot, the lantern and a train order ──
//   views: 0 the whole desk with the paper (front page up) · 1 front page from above · 2 masthead and headline close · 3 the paper turned over: back page.  ?lang= sets the language.
export async function demo(ctx) {
  const D = await (await import('./coffee_pot.js')).deskScene(ctx, { paper: false });
  const NP = await build(ctx, { lang: ctx.Q.get('lang') || 'en' }), y = D.top + .003;
  NP.group.rotation.set(-Math.PI / 2, 0, .18); NP.group.position.set(.05, y, .02);
  const V = (x, yy, z) => new THREE.Vector3(x, yy, z), c = NP.group.position;
  const VIEWS = [
    { pos: V(...D.cams.wide.slice(0, 3)), look: V(...D.cams.wide.slice(3, 6)), fov: D.cams.wide[6], flip: 0 },
    { pos: V(.25, 1.85, .75), look: V(.08, D.top, -.05), fov: 38, flip: 0 },
    { pos: V(.1, 1.05, .1), look: V(.07, D.top, -.27), fov: 30, flip: 0 },
    { pos: V(-.3, 1.5, .75), look: V(.05, D.top, 0), fov: 36, flip: 1 },
  ];
  return { dur: VIEWS.length, update(t) { const v = VIEWS[Math.max(0, Math.min(VIEWS.length - 1, Math.floor(t + 1e-6)))];
    // turned over: the back page up, its top edge away from the camera
    NP.group.rotation.set(v.flip ? Math.PI / 2 : -Math.PI / 2, 0, v.flip ? Math.PI + .18 : .18); NP.group.position.copy(c);
    ctx.setCam(v.pos.toArray(), v.look.toArray(), v.fov); ctx.setFocus(v.look, { range: .3, max: 3 }); } };
}
