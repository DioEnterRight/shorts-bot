// ENGINE kits/places: PAINTED textures (Canvas2D, deterministic). The references' sets are painted, not flat colour:
// plank grain and seams, tile grout, plaster patches, wallpaper motifs, brick courses, grime at the foot of every wall.
// Adapted from the owner's cartoon-short-kit (engine/paint.js). Each painter takes the set's base colour, so a place's
// data keeps choosing the palette; the texture adds the hand-painted detail on top of it.
import * as THREE from 'three';

const rng = (seed: number) => { let s = seed >>> 0 || 1; return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); };
const hsl = (h: number, s: number, l: number, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;
/** hex -> [h 0-360, s 0-100, l 0-100] */
const toHsl = (hex: string): [number, number, number] => { const c = new THREE.Color(hex), o = {h: 0, s: 0, l: 0}; c.getHSL(o); return [o.h * 360, o.s * 100, o.l * 100]; };
const cache = new Map<string, THREE.Texture>();
const make = (key: string, w: number, h: number, rx: number, ry: number, draw: (g: CanvasRenderingContext2D, r: () => number) => void) => {
  const k = `${key}|${rx.toFixed(2)}|${ry.toFixed(2)}`;
  if (cache.has(k)) return cache.get(k)!;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  draw(g, rng([...key].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)));
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(k, t); return t;
};
const blots = (g: CanvasRenderingContext2D, r: () => number, w: number, h: number, n: number, col: () => string, sz: [number, number]) => {
  for (let i = 0; i < n; i++) { g.fillStyle = col(); g.beginPath(); g.ellipse(r() * w, r() * h, sz[0] + r() * sz[1], (sz[0] + r() * sz[1]) * 0.6, r() * 3, 0, 7); g.fill(); }
};

/** wooden floor / deck: planks with grain strokes, dark seams, butt joints with nail pairs, knots. 1 tile = 8 planks */
export const planks = (col: string, rx = 1, ry = 1) => make('planks:' + col, 512, 512, rx, ry, (g, r) => {
  const [H, S, L] = toHsl(col), n = 8, w = 512 / n;
  for (let i = 0; i < n; i++) {
    const l = L - 4 + r() * 9; g.fillStyle = hsl(H, S, l); g.fillRect(i * w, 0, w, 512);
    for (let k = 0; k < 14; k++) { g.strokeStyle = hsl(H - 4, S, l - 9 - r() * 8, 0.45); g.lineWidth = 1 + r() * 2; g.beginPath(); const x = i * w + 4 + r() * (w - 8);
      g.moveTo(x, 0); g.bezierCurveTo(x + r() * 6 - 3, 170, x + r() * 6 - 3, 340, x + r() * 4 - 2, 512); g.stroke(); }
    const cut = r() * 512; g.fillStyle = 'rgba(36,23,20,.85)'; g.fillRect(i * w, cut, w, 3);
    g.fillStyle = 'rgba(36,23,20,.9)'; for (const y of [cut - 14, cut + 14]) { g.beginPath(); g.arc(i * w + w * 0.3, y, 2.2, 0, 7); g.arc(i * w + w * 0.7, y, 2.2, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(36,23,20,.9)'; g.fillRect(i * w, 0, 3, 512);
    g.fillStyle = hsl(H, S, l + 8, 0.35); g.fillRect(i * w + 3, 0, 3, 512);
    if (r() < 0.5) { g.fillStyle = hsl(H, S, l - 15, 0.8); g.beginPath(); g.ellipse(i * w + w / 2, r() * 512, 5, 9, 0, 0, 7); g.fill(); }
  }
});
/** floor tiles with grout, per-tile tone and a soft sheen; checker when `check` is given */
export const tiles = (col: string, rx = 1, ry = 1, check?: string) => make(`tiles:${col}:${check}`, 512, 512, rx, ry, (g, r) => {
  const [H, S, L] = toHsl(col), n = 4, w = 512 / n;
  g.fillStyle = hsl(H, Math.max(0, S - 20), Math.max(10, L - 30)); g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < n; x++) for (let y = 0; y < n; y++) {
    const base = check && (x + y) % 2 ? toHsl(check) : [H, S, L], l = base[2] - 3 + r() * 6;
    g.fillStyle = hsl(base[0], base[1], l); g.fillRect(x * w + 3, y * w + 3, w - 6, w - 6);
    g.fillStyle = hsl(base[0], base[1], l + 9, 0.5); g.fillRect(x * w + 8, y * w + 8, w * 0.5, 5);
    for (let k = 0; k < 5; k++) { g.fillStyle = hsl(base[0], base[1], l - 7, 0.35); g.beginPath(); g.ellipse(x * w + r() * w, y * w + r() * w, 3 + r() * 10, 2 + r() * 6, r() * 3, 0, 7); g.fill(); }
  }
});
/** concrete / stone floor: mottled patches, specks, a few hairline cracks */
export const concrete = (col: string, rx = 1, ry = 1) => make('concrete:' + col, 512, 512, rx, ry, (g, r) => {
  const [H, S, L] = toHsl(col); g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  blots(g, r, 512, 512, 120, () => hsl(H, S, L - 4 + r() * 7, 0.25), [8, 26]);
  blots(g, r, 512, 512, 700, () => hsl(H, S, L - 14 + r() * 22, 0.4), [1, 2]);
  g.strokeStyle = hsl(H, S, L - 25, 0.5); g.lineWidth = 1.4;
  for (let k = 0; k < 5; k++) { let x = r() * 512, y = r() * 512; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 6; i++) { x += r() * 40 - 20; y += r() * 40 - 20; g.lineTo(x, y); } g.stroke(); }
});
/** dirt / paved / grass ground: broad painted patches + fine strokes */
export const ground = (kind: string, col: string, rx = 1, ry = 1) => make(`ground:${kind}:${col}`, 512, 512, rx, ry, (g, r) => {
  const [H, S, L] = toHsl(col); g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  blots(g, r, 512, 512, 110, () => hsl(H + r() * 10 - 5, S, L - 5 + r() * 9, 0.3), [10, 30]);
  if (kind === 'grass' || kind === 'field') {
    for (let i = 0; i < 1400; i++) { const x = r() * 512, y = r() * 512; g.strokeStyle = hsl(H + r() * 20 - 10, S + 5, L - 12 + r() * 22, 0.9); g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r() * 4 - 2, y - 5 - r() * 7); g.stroke(); }
    for (let i = 0; i < 24; i++) { g.fillStyle = ['#f3e27a', '#ffffff', '#e8a0c0'][i % 3]; g.beginPath(); g.arc(r() * 512, r() * 512, 2.5, 0, 7); g.fill(); }
    return;
  }
  if (kind === 'paved') { g.strokeStyle = hsl(H, S, L - 22, 0.45); g.lineWidth = 3;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { const o = (y % 2) * 64; g.strokeRect(x * 128 + o + 2, y * 64 + 2, 124, 60); } }
  blots(g, r, 512, 512, 700, () => hsl(H, S, L - 22 + r() * 34, 0.5), [1, 3]);
});
/** walls. kind: plaster (soft patches) | wallpaper (stripes + motif) | brick | panel (vertical boards) | steel (riveted plates)
 *  | tile (glazed squares). Every wall gets grime toward its foot and a light skirting shadow. 1 tile = 2 m wide x 2 m high */
export const wall = (kind: string, col: string, rx = 1, ry = 1) => make(`wall:${kind}:${col}`, 512, 512, rx, ry, (g, r) => {
  const [H, S, L] = toHsl(col); g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  if (kind === 'wallpaper') {
    for (let i = 0; i < 8; i++) { g.fillStyle = hsl(H, S, L + (i % 2 ? -5 : 3)); g.fillRect(i * 64, 0, 64, 512); }
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * 64 + 32, cy = y * 64 + 32 + (x % 2) * 32;
      g.fillStyle = hsl(H + 20, S, L - 14, 0.55); g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; g.ellipse(cx + Math.cos(a) * 7, cy + Math.sin(a) * 7, 6, 3.5, a, 0, 7); } g.fill();
      g.fillStyle = hsl(H + 40, S, L + 10, 0.6); g.beginPath(); g.arc(cx, cy, 2.6, 0, 7); g.fill(); }
  } else if (kind === 'brick') {
    g.fillStyle = hsl(H, Math.max(0, S - 25), Math.min(90, L + 25)); g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { const l = L - 6 + r() * 12;
      g.fillStyle = hsl(H + r() * 8 - 4, S, l); g.beginPath(); g.roundRect(x * 128 + (y % 2) * 64 + 3, y * 32 + 3, 122, 26, 4); g.fill();
      g.fillStyle = hsl(H, S, l + 8, 0.5); g.fillRect(x * 128 + (y % 2) * 64 + 6, y * 32 + 5, 110, 4); }
  } else if (kind === 'panel') {
    for (let i = 0; i < 8; i++) { const l = L - 4 + r() * 8; g.fillStyle = hsl(H, S, l); g.fillRect(i * 64, 0, 64, 512);
      for (let k = 0; k < 8; k++) { g.strokeStyle = hsl(H - 4, S, l - 10, 0.4); g.lineWidth = 1 + r() * 1.5; const x = i * 64 + 4 + r() * 56; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4, 170, x - 4, 340, x + 2, 512); g.stroke(); }
      g.fillStyle = 'rgba(36,23,20,.6)'; g.fillRect(i * 64, 0, 3, 512); }
  } else if (kind === 'steel') {
    for (let y = 0; y < 4; y++) for (let x = 0; x < 2; x++) { const l = L - 4 + r() * 8; g.fillStyle = hsl(H, S, l); g.fillRect(x * 256 + 3, y * 128 + 3, 250, 122);
      g.fillStyle = hsl(H, S, l + 10, 0.5); g.fillRect(x * 256 + 8, y * 128 + 8, 240, 6);
      g.fillStyle = hsl(H, S, l - 25); for (const [a, b] of [[12, 12], [244, 12], [12, 116], [244, 116]]) { g.beginPath(); g.arc(x * 256 + a, y * 128 + b, 4, 0, 7); g.fill(); } }
  } else if (kind === 'tile') {
    g.fillStyle = hsl(H, Math.max(0, S - 20), Math.min(95, L + 15)); g.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const l = L - 3 + r() * 6; g.fillStyle = hsl(H, S, l); g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60);
      g.fillStyle = hsl(H, S, l + 12, 0.5); g.fillRect(x * 64 + 6, y * 64 + 6, 22, 4); }
  } else {   // plaster
    blots(g, r, 512, 512, 140, () => hsl(H, S, L - 3 + r() * 5, 0.22), [8, 24]);
    blots(g, r, 512, 512, 300, () => hsl(H, S, L - 10 + r() * 14, 0.3), [1, 2]);
  }
  // grime toward the foot of the wall (the texture's bottom = the floor) and a faint top shadow under the ceiling
  const gr = g.createLinearGradient(0, 0, 0, 512);
  gr.addColorStop(0, 'rgba(30,20,30,.16)'); gr.addColorStop(0.18, 'rgba(30,20,30,0)'); gr.addColorStop(0.72, 'rgba(30,20,30,0)'); gr.addColorStop(1, 'rgba(30,20,30,.22)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
});
/** soft light patch (window light on floor / wall): white core fading to the edges, for additive cards */
export const glow = () => make('glow', 256, 256, 1, 1, (g) => {
  const gr = g.createRadialGradient(128, 128, 10, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.55, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
});
/** soft sun rays radiating from the centre (the moving layer over the sky's painted fan) */
export const sunFan = () => make('sunFan', 256, 256, 1, 1, (g) => {
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2, w = 0.06 + (i % 3) * 0.025, gr = g.createRadialGradient(128, 128, 4, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(0.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr;
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a - w) * 128, 128 + Math.sin(a - w) * 128); g.lineTo(128 + Math.cos(a + w) * 128, 128 + Math.sin(a + w) * 128); g.fill(); }
});
/** a light's reflection on a wet street: bright near the light (top), broken into ripples, fading toward the camera */
export const streak = () => make('streak', 64, 256, 1, 1, (g) => {
  for (let y = 0; y < 256; y += 3) {
    const k = Math.pow(1 - y / 256, 1.6), wob = Math.sin(y * 0.35) * 6 + Math.sin(y * 0.11) * 4, hw = 10 + (y / 256) * 14;
    const gr = g.createLinearGradient(32 + wob - hw, 0, 32 + wob + hw, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${(0.25 + 0.75 * k) * (y % 9 < 6 ? 1 : 0.35)})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, y, 64, 3);
  }
});
/** a window's light shaft seen side on: 4 bright bands (the panes and mullions) that fade from the window to the floor */
export const rays = () => make('rays', 256, 256, 1, 1, (g) => {
  g.filter = 'blur(5px)';
  for (const [x, w, a] of [[30, 38, 0.95], [82, 30, 0.75], [128, 44, 1], [188, 32, 0.8]] as [number, number, number][]) {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(0.7, `rgba(255,255,255,${a * 0.45})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(x, 0, w, 256);
  }
  g.filter = 'none';
  const side = g.createLinearGradient(0, 0, 256, 0); side.addColorStop(0, 'rgba(0,0,0,1)'); side.addColorStop(0.12, 'rgba(0,0,0,0)'); side.addColorStop(0.88, 'rgba(0,0,0,0)'); side.addColorStop(1, 'rgba(0,0,0,1)');
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = side; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
});
/** window light shape: four panes with soft edges (a window's light falling on the floor) */
export const paneLight = () => make('paneLight', 256, 256, 1, 1, (g) => {
  g.filter = 'blur(6px)'; g.fillStyle = '#fff';
  for (const [x, y] of [[24, 24], [134, 24], [24, 134], [134, 134]]) g.fillRect(x, y, 98, 98);
  g.filter = 'none';
});
