// cast/en_kit.js (Cons & Coins, on the ORG engine): what the people of our English films share: the light skin of the pack's own cast with bare hands, cheeks, lashes, hair caps, buttons, the flower print of 1938.
// Taken from the test film flour-dress (branch wip/test-video-en, dbc4737a, cast/flour_cast.js). No lettering here: words on cloth belong to the film.
export const OUT = '#1d1722', TAU = Math.PI * 2, PI = Math.PI;
// the pack draws every head in one paper white (figure.js SKIN); its bare hands get a warmer tone, so that they do not read as gloves
export const TONE_EN = { paper: { skin: '#fcfbf7', hand: '#f6e6d8' } };
// the rig's side hair is cut off square and from the side grows to the eye, a card on the cheek; here it ends in a sideburn (the same curve as in in_kit.js, which stays untouched: every Indian verdict is stamped with it)
const soft = Hd => (sg, y0, y1, k, col) => Hd.frame(c => { const ke = Math.max(.03, Math.min(.52, k - sg * Hd.fx * .4)), X = y => sg * (Math.sqrt(Math.max(0, 1 - y * y)) - ke), yk = y0 + .34, n = 12;
  c.beginPath(); c.moveTo(sg * 1.4, y1); for (let i = 0; i <= n; i++) { const y = y1 + (yk - y1) * i / n; c.lineTo(X(y), y); }
  c.bezierCurveTo(X(yk - .12), yk - .12, X(yk - .2) + sg * .02, y0 + .02, X(y0) + sg * ke * .5, y0 + .02); c.quadraticCurveTo(X(y0) + sg * ke * .85, y0 - .02, sg * 1.4, y0 - .34); c.closePath(); c.fillStyle = col; c.fill(); });
const softHair = hair => hair && (Hd => { const own = Hd.side; Hd.side = soft(Hd); hair(Hd); Hd.side = own; });
export const bare = (def, sleeve, flare = .1, tone = TONE_EN.paper) => ({ ...def, hair: softHair(def.hair), skin: tone.skin, hand: [tone.hand], mitten: undefined, glove: { col: tone.hand, cuff: sleeve, flare } });
export const PRINT = { ground: '#f3e7cc', red: '#c8402f', redMid: '#f2c14b', blue: '#3d6fb0', blueMid: '#f3e7cc', leaf: '#5c8a4a', ink: '#1c1a1c' };
export const LWH = Hd => 2.2 * Hd.wOut / Hd.R;
export const dot = (c, x, y, r, col) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill(); };
// one five-petal flower with two leaves, r = the petal's radius (metres on the body)
export const bloom = (r, col, mid, turn) => c => { c.strokeStyle = PRINT.leaf; c.lineCap = 'round'; c.lineWidth = r * .75; for (const a of [turn + .4, turn + 2.9]) { c.beginPath(); c.moveTo(Math.cos(a) * r * 1.5, Math.sin(a) * r * 1.5); c.lineTo(Math.cos(a) * r * 2.9, Math.sin(a) * r * 2.9); c.stroke(); }
  for (let i = 0; i < 5; i++) { const a = turn + i / 5 * TAU; dot(c, Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, r, col); } dot(c, 0, 0, r * .72, mid); };
export const strew = (B, v0, v1, cols, rows, r) => { for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const red = (i + j * 2) % 5 < 3, big = (i + j) % 2; B.spot((i + (j % 2) * .5) / cols * TAU, v0 + (v1 - v0) * (j + .5) / rows, bloom(r * (big ? 1 : .72), red ? PRINT.red : PRINT.blue, red ? PRINT.redMid : PRINT.blueMid, i * 1.3 + j)); } };
export const cheeks = (c, a = .4) => { for (const sg of [-1, 1]) { c.beginPath(); c.ellipse(sg * .52, -.3, .14, .085, 0, 0, TAU); c.fillStyle = `rgba(236,112,120,${a})`; c.fill(); } };
export const lashes = (c, E) => { if (E.wide < .5 && E.squint < .85 && E.blink < .55) for (const sg of [-1, 1]) for (const d of [0, .08]) { c.beginPath(); c.moveTo(sg * (.47 + d * .4), .01 + d * .2); c.lineTo(sg * (.56 + d * .5), .08 + d * .1); c.lineWidth = .04; c.strokeStyle = OUT; c.stroke(); } };
export const button = (B, ph, v, r, col, dk) => B.spot(ph, v, c => { dot(c, 0, 0, r, col); c.lineWidth = r * .35; c.strokeStyle = dk; c.stroke(); });
export const cap = (Hd, y, col, hi) => Hd.frame(c => { c.beginPath(); c.moveTo(-1.3, y - .1); c.quadraticCurveTo(-.55, y + .2, Hd.fx * .3, y - .02); c.quadraticCurveTo(.55, y + .2, 1.3, y - .1); c.lineTo(1.3, 1.4); c.lineTo(-1.3, 1.4); c.closePath(); c.fillStyle = col; c.fill();
  c.strokeStyle = hi; c.lineWidth = .035; c.lineCap = 'round'; for (const x of [-.62, -.32, .34, .64]) { c.beginPath(); c.moveTo(x, y + .16); c.quadraticCurveTo(x * .9, .85, x * .66, 1.0); c.stroke(); } });
export const nape = (Hd, col, y) => { if (Hd.back < .02) return; Hd.frame(c => { c.globalAlpha = Hd.back; c.beginPath(); c.moveTo(-1.2, 1.3); c.lineTo(1.2, 1.3); for (let i = 0; i <= 12; i++) { const x = 1.2 - 2.4 * i / 12; c.lineTo(x, y - .06 * Math.abs(Math.sin(i * 1.3))); } c.closePath(); c.fillStyle = col; c.fill(); c.globalAlpha = 1; }); };
