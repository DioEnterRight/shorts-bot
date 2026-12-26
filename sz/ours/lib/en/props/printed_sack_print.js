// props/printed_sack_print.js (Cons & Coins, on the ORG engine): the flower print of the Tallgrass mill on a plain 2D canvas: no engine, no fonts, no waiting, so a painted costume can use it too.
//   import { flowerTile, TILE_M, FLOWER } from '../props/printed_sack_print.js';   (printed_sack.js passes the same names on)
//   flowerTile({ px = 1024, ground })    one square of cloth, TILE_M (.24 m) on each side, that repeats without a seam on all four sides. In a figure's costume: c.createPattern(flowerTile(), 'repeat')
//                                        with setTransform(new DOMMatrix().scale(pixels per metre * TILE_M / px))
//   SPOTS        the sixteen flowers of a square, in metres from its upper left corner: { x, y, r, red, rot, big }; petalR(a) = the outline of a flower of radius 1. The drum of print_table.js is cut from them.
//   printTile(print, { px, ground })   the same square for any print: 'flowers' | 'dots' (blue on cream) | 'checks' (green gingham on cream)
// Own drawing after no real print: red and blue five-petal flowers in two sizes, staggered rows, green leaves, cream cotton; red a little more than blue (9 to 7).
export const FLOWER = { ground: '#f3e7cc', red: '#c8402f', redEye: '#f2c14b', blue: '#3d6fb0', blueEye: '#f3e7cc', leaf: '#5c8a4a', ink: '#1c1a1c' };
export const TILE_M = .24;
const PI = Math.PI, ROWS = [['R', 'b', 'B', 'r'], ['r', 'B', 'r', 'R'], ['B', 'r', 'R', 'b'], ['b', 'R', 'b', 'R']];   // capital = the big flower
export const SPOTS = ROWS.flatMap((row, j) => row.map((k, i) => { const big = k < 'a', n = j * 4 + i, w = s => Math.sin(n * 12.9898 + s) * .5;
  return { x: (i + .25 + (j % 2) * .5 + w(1) * .1) * TILE_M / 4, y: (j + .5 + w(2) * .1) * TILE_M / 4, r: (big ? .0292 : .0188) * (1 + w(3) * .06), red: k.toLowerCase() === 'r', rot: w(4) * 2.4, big }; }));
// five round petals with a small notch in the tip of each
export const petalR = a => { const q = Math.abs(Math.cos(2.5 * a)), d = Math.acos(Math.min(1, q)) / 2.5; return .36 + .64 * Math.pow(q, .5) - .07 * Math.exp(-((d / .1) ** 2)); };
// the leaves of a flower: angle, length and half width in flower radii
export const LEAVES = big => (big ? [[.63, 1.62, .25], [2.9, 1.52, .23], [4.5, 1.46, .22]] : [[.9, 1.8, .3], [3.8, 1.72, .28]]);
const shade = (h, k) => { const v = [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(h.slice(i, i + 2), 16) * k)))); return `rgb(${v})`; };

function flower(c, s, q) {
  c.save(); c.translate(q.x * s, q.y * s); c.rotate(q.rot); const R = q.r * s, col = q.red ? FLOWER.red : FLOWER.blue;
  for (const [a, l, w] of LEAVES(q.big)) { c.save(); c.rotate(a); c.beginPath(); c.moveTo(R * .4, 0); c.quadraticCurveTo(R * l * .72, -R * w * 1.9, R * l, 0); c.quadraticCurveTo(R * l * .72, R * w * 1.9, R * .4, 0); c.fillStyle = FLOWER.leaf; c.fill();
    c.strokeStyle = shade(FLOWER.leaf, .62); c.lineWidth = R * .045; c.lineCap = 'round'; c.beginPath(); c.moveTo(R * .6, 0); c.lineTo(R * l * .93, 0); c.stroke(); c.restore(); }
  c.beginPath(); for (let i = 0; i <= 150; i++) { const a = i / 150 * 2 * PI, r = petalR(a) * R; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } c.closePath(); c.fillStyle = col; c.fill();
  // the dark line block, a hair out of register as on a cheap print
  c.translate(R * .02, R * .016); c.strokeStyle = shade(col, .6); c.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a = i * 2 * PI / 5; c.lineWidth = R * .05; c.beginPath(); c.moveTo(Math.cos(a + PI / 5) * R * .2, Math.sin(a + PI / 5) * R * .2); c.lineTo(Math.cos(a + PI / 5) * R * .47, Math.sin(a + PI / 5) * R * .47); c.stroke();
    c.lineWidth = R * .034; for (const d of [-.2, 0, .2]) { c.beginPath(); c.moveTo(Math.cos(a + d * 1.3) * R * .36, Math.sin(a + d * 1.3) * R * .36); c.lineTo(Math.cos(a + d) * R * (d ? .64 : .74), Math.sin(a + d) * R * (d ? .64 : .74)); c.stroke(); } }
  c.translate(-R * .02, -R * .016); c.beginPath(); c.arc(0, 0, R * .25, 0, 7); c.fillStyle = q.red ? FLOWER.redEye : FLOWER.blueEye; c.fill(); c.fillStyle = shade(col, .6);
  for (let i = 0; i < 6; i++) { const a = i * PI / 3; c.beginPath(); c.arc(Math.cos(a) * R * .14, Math.sin(a) * R * .14, R * .026, 0, 7); c.fill(); }
  c.restore();
}

export function flowerTile({ px = 1024, ground = FLOWER.ground } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'), s = px / TILE_M;
  c.fillStyle = ground; c.fillRect(0, 0, px, px);
  for (const q of SPOTS) for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) { const p = { ...q, x: q.x + dx * TILE_M, y: q.y + dy * TILE_M }, m = q.r * 1.9; if (p.x > -m && p.x < TILE_M + m && p.y > -m && p.y < TILE_M + m) flower(c, s, p); }   // what crosses an edge comes in at the other one
  return cv;
}

export const PRINTS = ['flowers', 'dots', 'checks'];
export function printTile(print = 'flowers', { px = 1024, ground = FLOWER.ground } = {}) {
  if (print === 'flowers') return flowerTile({ px, ground }); if (!PRINTS.includes(print)) throw new Error(`printed_sack: no print '${print}' (${PRINTS.join(', ')})`);
  const cv = document.createElement('canvas'); cv.width = cv.height = px; const c = cv.getContext('2d'); c.fillStyle = ground; c.fillRect(0, 0, px, px);
  if (print === 'dots') { const n = 4, s = px / n; c.fillStyle = FLOWER.blue; for (let j = 0; j < n; j++) for (let i = 0; i <= n; i++) { c.beginPath(); c.arc((i + (j % 2) * .5) * s, (j + .5) * s, s * .21, 0, 7); c.fill(); } }
  else { const n = 5, s = px / n; c.fillStyle = FLOWER.leaf; c.globalAlpha = .55; for (let i = 0; i < n; i++) { c.fillRect(i * s, 0, s / 2, px); c.fillRect(0, i * s, px, s / 2); } }   // gingham: where two stripes cross it is darkest
  return cv;
}
