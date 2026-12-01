// 3D characters v3: face + clothes painters (Canvas2D -> textures), in the English-reference style: big ball head,
// tiny dark line/dot eyes, short thick brows, simple mouth lines, toothy grins; clothes drawn onto the 3D bean body.
import * as THREE from 'three';
import {installBrush} from './brush';
import type {Look} from './charparts';

export const INK3 = '#1c1014';   // style_spec.json ink: warm dark plum (measured on the references)
export type Expr3 = 'neutral' | 'happy' | 'smile' | 'grin' | 'laugh' | 'smug' | 'smirk' | 'proud' | 'sad' | 'cry' | 'worried' | 'scared'
  | 'shock' | 'surprised' | 'angry' | 'rage' | 'disgust' | 'confused' | 'bored' | 'tired' | 'closed' | 'wink' | 'love' | 'determined'
  | 'sly' | 'embarrassed' | 'nervous' | 'thinking' | 'dizzy' | 'fake';
type Eye = 'dot' | 'wide' | 'happy' | 'closed' | 'line' | 'wink' | 'x' | 'heart' | 'half' | 'up' | 'tear';
type Brow = 'flat' | 'up' | 'angry' | 'worried' | 'smug' | 'none' | 'knit';
export type Mouth = 'line' | 'smile' | 'grin' | 'teeth' | 'frown' | 'o' | 'smirk' | 'wavy' | 'open' | 'laugh' | 'flat' | 'tongue';
export const FACE3: Record<Expr3, {e: Eye; b: Brow; m: Mouth; blush?: boolean; sweat?: boolean}> = {
  neutral: {e: 'dot', b: 'flat', m: 'line'}, happy: {e: 'dot', b: 'up', m: 'smile'}, smile: {e: 'happy', b: 'up', m: 'smile'},
  grin: {e: 'happy', b: 'up', m: 'grin'}, laugh: {e: 'closed', b: 'up', m: 'laugh'}, smug: {e: 'half', b: 'smug', m: 'smirk'},
  smirk: {e: 'dot', b: 'smug', m: 'smirk'}, proud: {e: 'closed', b: 'up', m: 'smile'}, sad: {e: 'dot', b: 'worried', m: 'frown'},
  cry: {e: 'tear', b: 'worried', m: 'wavy'}, worried: {e: 'wide', b: 'worried', m: 'wavy', sweat: true}, scared: {e: 'wide', b: 'worried', m: 'teeth', sweat: true},
  shock: {e: 'wide', b: 'up', m: 'o'}, surprised: {e: 'wide', b: 'up', m: 'open'}, angry: {e: 'dot', b: 'angry', m: 'frown'},
  rage: {e: 'dot', b: 'angry', m: 'teeth'}, disgust: {e: 'half', b: 'knit', m: 'wavy'}, confused: {e: 'dot', b: 'smug', m: 'wavy'},
  bored: {e: 'line', b: 'flat', m: 'flat'}, tired: {e: 'half', b: 'worried', m: 'open', sweat: true}, closed: {e: 'closed', b: 'flat', m: 'smile'},
  wink: {e: 'wink', b: 'smug', m: 'grin'}, love: {e: 'heart', b: 'up', m: 'smile', blush: true}, determined: {e: 'dot', b: 'angry', m: 'line'},
  sly: {e: 'half', b: 'smug', m: 'smirk'}, embarrassed: {e: 'happy', b: 'worried', m: 'wavy', blush: true, sweat: true},
  nervous: {e: 'dot', b: 'worried', m: 'teeth', sweat: true}, thinking: {e: 'up', b: 'smug', m: 'flat'}, dizzy: {e: 'x', b: 'none', m: 'wavy'},
  fake: {e: 'wide', b: 'up', m: 'grin'},
};

const cache = new Map<string, THREE.Texture>();
/** ppm: canvas pixels per metre of the painted part (face decal ~870, clothes wrap ~760) -> hand-inked brush lines */
const mkTex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, transparent = true, ppm = 870, geomMm = 18) => {
  if (cache.has(key)) return cache.get(key)!;
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d')!;
  g.lineCap = 'round'; g.lineJoin = 'round'; if (!transparent) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }
  installBrush(g, ppm, geomMm); draw(g);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; cache.set(key, t); return t;
};

/** face decal (512 x 512) mapped on the front patch of the head sphere: centre of the canvas = centre of the face */
export function faceTex(L: Look, expr: Expr3, mouth: Mouth | null, blink: boolean, lookX: number, lookY: number, browLift = 0): THREE.Texture {
  const F = FACE3[expr] ?? FACE3.neutral, m = mouth ?? F.m, ex = blink && !['closed', 'happy', 'x', 'heart', 'line'].includes(F.e) ? 'closed' : F.e;
  const lx = Math.round(lookX * 2) / 2, ly = Math.round(lookY * 2) / 2;
  const key = `face:${browLift}:${L.mask}:${L.glasses}:${L.mustache}:${L.hair}:${expr}:${m}:${ex}:${lx}:${ly}`;
  return mkTex(key, 512, 512, (g) => {
    const W = 512, ink = INK3, cx = W / 2, ey = 236, dx = 62 + 0, px = lx * 7, py = ly * 6;
    g.translate(cx, 270); g.scale(1.26, 1.26); g.translate(-cx, -270);   // reference faces: clear features, the ball stays mostly skin
    g.strokeStyle = ink; g.fillStyle = ink;
    if (L.mask) {   // robber's eye mask: a dark band with two white eye holes (the eyes are drawn on top)
      g.fillStyle = '#26222c'; g.beginPath(); g.moveTo(cx - 150, ey - 40); g.quadraticCurveTo(cx, ey - 62, cx + 150, ey - 40); g.lineTo(cx + 142, ey + 38);
      g.quadraticCurveTo(cx, ey + 22, cx - 142, ey + 38); g.closePath(); g.fill();
      g.fillStyle = '#fbf7f0'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * dx, ey, 34, 26, 0, 0, 7); g.fill(); }
      g.fillStyle = ink;
    }
    // eyes
    for (const s of [-1, 1]) {
      const x = cx + s * dx, kind = ex === 'wink' ? (s > 0 ? 'happy' : 'dot') : ex;
      g.lineWidth = 11;
      if (kind === 'dot' || kind === 'tear') { g.beginPath(); g.ellipse(x + px, ey + py, 12, 17, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + px - 3, ey + py - 6, 4, 0, 7); g.fill(); g.fillStyle = ink;
        if (kind === 'tear') { g.fillStyle = '#7ac8f0'; g.beginPath(); g.ellipse(x + 6, ey + 40, 8, 14, 0, 0, 7); g.fill(); g.fillStyle = ink; } }
      else if (kind === 'wide') { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, ey, 24, 28, 0, 0, 7); g.fill(); g.lineWidth = 7; g.stroke(); g.fillStyle = ink; g.beginPath(); g.arc(x + px * 1.4, ey + py * 1.2 + 2, 9, 0, 7); g.fill(); }
      else if (kind === 'happy') { g.beginPath(); g.arc(x, ey + 10, 20, Math.PI * 1.15, Math.PI * 1.85); g.stroke(); }
      else if (kind === 'closed') { g.beginPath(); g.arc(x, ey - 6, 20, Math.PI * 0.15, Math.PI * 0.85); g.stroke(); }
      else if (kind === 'line') { g.beginPath(); g.moveTo(x - 18, ey); g.lineTo(x + 18, ey); g.stroke(); }
      else if (kind === 'half') { g.beginPath(); g.ellipse(x + px, ey + 6, 11, 11, 0, 0, Math.PI); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(x - 20, ey); g.lineTo(x + 20, ey - s * 2); g.stroke(); }
      else if (kind === 'up') { g.beginPath(); g.ellipse(x + 4 * s, ey - 8, 10, 14, 0, 0, 7); g.fill(); }
      else if (kind === 'x') { g.lineWidth = 9; g.beginPath(); g.moveTo(x - 14, ey - 14); g.lineTo(x + 14, ey + 14); g.moveTo(x + 14, ey - 14); g.lineTo(x - 14, ey + 14); g.stroke(); }
      else if (kind === 'heart') { g.fillStyle = '#e0304a'; g.beginPath(); g.moveTo(x, ey + 16); g.bezierCurveTo(x - 30, ey - 6, x - 12, ey - 26, x, ey - 10); g.bezierCurveTo(x + 12, ey - 26, x + 30, ey - 6, x, ey + 16); g.fill(); g.fillStyle = ink; }
    }
    // brows: short thick strokes (the reference faces act mostly through brows)
    g.lineWidth = 17;
    const brow = (s: number, a: number, y: number) => { const x = cx + s * dx; g.beginPath(); g.moveTo(x - 22 * Math.cos(a), y - s * 22 * Math.sin(a) * -1); g.lineTo(x + 22 * Math.cos(a), y + s * 22 * Math.sin(a) * -1); g.stroke(); };
    const by = ey - 52 - browLift * 11;   // brow emphasis: lifted on a stressed word
    if (F.b === 'flat') { brow(-1, 0, by); brow(1, 0, by); }
    else if (F.b === 'up') { brow(-1, 0, by - 12); brow(1, 0, by - 12); }
    else if (F.b === 'angry') { for (const s of [-1, 1]) { const x = cx + s * dx; g.beginPath(); g.moveTo(x - s * 24, by + 14); g.lineTo(x + s * 20, by - 8); g.stroke(); } }
    else if (F.b === 'worried') { for (const s of [-1, 1]) { const x = cx + s * dx; g.beginPath(); g.moveTo(x - s * 24, by - 12); g.lineTo(x + s * 20, by + 6); g.stroke(); } }
    else if (F.b === 'knit') { for (const s of [-1, 1]) { const x = cx + s * dx; g.beginPath(); g.moveTo(x - s * 24, by + 10); g.quadraticCurveTo(x, by - 10, x + s * 20, by + 2); g.stroke(); } }
    else if (F.b === 'smug') { brow(-1, 0, by + 2); const x = cx + dx; g.beginPath(); g.moveTo(x - 22, by - 6); g.quadraticCurveTo(x, by - 24, x + 22, by - 10); g.stroke(); }
    // mustache
    if (L.mustache) { g.save(); g.translate(cx, 318); g.scale(0.72, 0.8); g.translate(-cx, -318);   // reference moustaches: about a third of the face
      g.fillStyle = L.hair === '#e6e2dc' || L.hair === '#d8d4dc' ? '#9a96a4' : '#2a2024'; g.beginPath(); g.moveTo(cx, 312);
      g.bezierCurveTo(cx - 20, 292, cx - 70, 296, cx - 78, 330); g.quadraticCurveTo(cx - 40, 322, cx, 330); g.quadraticCurveTo(cx + 40, 322, cx + 78, 330); g.bezierCurveTo(cx + 70, 296, cx + 20, 292, cx, 312); g.fill();
      g.lineWidth = 5; g.strokeStyle = ink; g.stroke(); g.fillStyle = ink; g.restore(); }
    // mouth
    const my = L.mustache ? 344 : 330; g.lineWidth = 10; g.strokeStyle = ink;
    const teethBox = (w: number, h: number, open: boolean) => { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(cx - w / 2, my - h / 2, w, h, open ? h / 2 : 10); g.fill(); g.lineWidth = 8; g.stroke();
      g.lineWidth = 4; g.beginPath(); g.moveTo(cx - w / 2 + 6, my); g.lineTo(cx + w / 2 - 6, my); for (let k = 1; k < 5; k++) { const x = cx - w / 2 + (w * k) / 5; g.moveTo(x, my - h / 2 + 3); g.lineTo(x, my + h / 2 - 3); } g.stroke(); g.fillStyle = ink; };
    if (m === 'line') { g.beginPath(); g.moveTo(cx - 26, my); g.lineTo(cx + 26, my); g.stroke(); }
    else if (m === 'flat') { g.beginPath(); g.moveTo(cx - 18, my + 2); g.lineTo(cx + 18, my + 2); g.stroke(); }
    else if (m === 'smile') { g.beginPath(); g.arc(cx, my - 30, 42, Math.PI * 0.22, Math.PI * 0.78); g.stroke(); }
    else if (m === 'frown') { g.beginPath(); g.arc(cx, my + 34, 36, Math.PI * 1.25, Math.PI * 1.75); g.stroke(); }
    else if (m === 'smirk') { g.beginPath(); g.moveTo(cx - 28, my + 2); g.quadraticCurveTo(cx + 8, my + 8, cx + 34, my - 12); g.stroke(); }
    else if (m === 'wavy') { g.beginPath(); g.moveTo(cx - 34, my); for (let k = 1; k <= 4; k++) g.quadraticCurveTo(cx - 34 + (k - 0.5) * 17, my + (k % 2 ? -10 : 10), cx - 34 + k * 17, my); g.stroke(); }
    else if (m === 'o') { g.fillStyle = '#3a1020'; g.beginPath(); g.ellipse(cx, my + 6, 20, 26, 0, 0, 7); g.fill(); g.lineWidth = 8; g.stroke(); g.fillStyle = ink; }
    else if (m === 'open') { g.fillStyle = '#3a1020'; g.beginPath(); g.moveTo(cx - 34, my - 8); g.quadraticCurveTo(cx, my - 4, cx + 34, my - 8); g.quadraticCurveTo(cx + 26, my + 34, cx, my + 36); g.quadraticCurveTo(cx - 26, my + 34, cx - 34, my - 8); g.fill(); g.lineWidth = 8; g.stroke();
      g.fillStyle = '#e8737a'; g.beginPath(); g.ellipse(cx, my + 24, 16, 8, 0, 0, 7); g.fill(); g.fillStyle = ink; }
    else if (m === 'laugh' || m === 'tongue') { g.fillStyle = '#3a1020'; g.beginPath(); g.moveTo(cx - 52, my - 14); g.quadraticCurveTo(cx, my - 6, cx + 52, my - 14); g.quadraticCurveTo(cx + 40, my + 46, cx, my + 50); g.quadraticCurveTo(cx - 40, my + 46, cx - 52, my - 14); g.fill(); g.lineWidth = 8; g.stroke();
      g.fillStyle = '#fff'; g.fillRect(cx - 40, my - 12, 80, 13); g.fillStyle = '#e8737a'; g.beginPath(); g.ellipse(cx, my + 34, 22, 11, 0, 0, 7); g.fill(); g.fillStyle = ink; }
    else if (m === 'grin') teethBox(96, 44, true);
    else if (m === 'teeth') teethBox(78, 30, false);
    if (F.blush) { g.fillStyle = 'rgba(240,110,120,.45)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 110, ey + 60, 30, 16, 0, 0, 7); g.fill(); } g.fillStyle = ink; }
    if (L.glasses) { g.lineWidth = 7; for (const s of [-1, 1]) { g.beginPath(); g.arc(cx + s * dx, ey, 36, 0, 7); g.stroke(); } g.beginPath(); g.moveTo(cx - dx + 36, ey); g.lineTo(cx + dx - 36, ey); g.stroke(); }
    if (F.sweat) { g.fillStyle = '#8ad0f4'; g.beginPath(); g.moveTo(cx + 170, ey - 70); g.quadraticCurveTo(cx + 196, ey - 20, cx + 180, ey - 6); g.quadraticCurveTo(cx + 156, ey - 12, cx + 170, ey - 70); g.fill(); g.lineWidth = 5; g.stroke(); }
  }, true, 870, 1000);
}

/** clothes on the bean body (lathe UV: u 0.5 = front centre, v 0 = hem, v 1 = shoulders) - 1024 x 512 */
export function clothesTex(id: string, L: Look): THREE.Texture {
  return mkTex(`clothes3:${id}:${L.outfit}:${L.main}:${L.second}:${L.accent}:${L.pants}:${L.apron}:${L.check}:${L.lungi}:${L.dupatta}`, 1024, 512, (g) => {
    const W = 1024, H = 512, fx = W / 2, ink = INK3, o = L.outfit;
    g.fillStyle = L.main; g.fillRect(0, 0, W, H);
    const line = (pts: [number, number][], w = 6, c = ink) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
    const lower = (y0: number, col: string) => { g.fillStyle = col; g.fillRect(0, y0, W, H - y0); line([[0, y0], [W, y0]], 5); };
    if (L.check || o === 'shirt') { g.globalAlpha = 0.28; g.strokeStyle = L.check ?? L.accent; g.lineWidth = 9; for (let x = 0; x < W; x += 34) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 34) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.globalAlpha = 1; }
    if (o === 'suit' || o === 'vest') {
      lower(H * 0.84, L.pants ?? '#2c3449');
      g.fillStyle = L.second; g.beginPath(); g.moveTo(fx - 70, 0); g.lineTo(fx, 190); g.lineTo(fx + 70, 0); g.fill(); line([[fx - 70, 0], [fx, 190], [fx + 70, 0]], 6);
      g.fillStyle = o === 'vest' ? L.second : L.accent; if (o === 'suit') { g.beginPath(); g.moveTo(fx - 13, 10); g.lineTo(fx + 13, 10); g.lineTo(fx + 18, 160); g.lineTo(fx, 190); g.lineTo(fx - 18, 160); g.fill(); line([[fx - 13, 10], [fx - 18, 160], [fx, 190], [fx + 18, 160], [fx + 13, 10]], 4);
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 5; for (let y = 40; y < 160; y += 30) { g.beginPath(); g.moveTo(fx - 12, y); g.lineTo(fx + 12, y - 10); g.stroke(); } }
      line([[fx - 70, 0], [fx - 26, 230]], 6); line([[fx + 70, 0], [fx + 26, 230]], 6); line([[fx, 200], [fx, H * 0.84]], 4, 'rgba(28,26,46,.5)');
      for (const y of [260, 330]) { g.fillStyle = '#d9c9a8'; g.beginPath(); g.arc(fx + 14, y, 9, 0, 7); g.fill(); line([[fx + 5, y], [fx + 23, y]], 3); }
    } else if (o === 'hustle') {
      lower(H * 0.84, L.pants ?? '#3a5a9a'); g.fillStyle = L.second; g.fillRect(fx - 70, 0, 140, H * 0.84); line([[fx - 70, 0], [fx - 70, H * 0.84]], 6); line([[fx + 70, 0], [fx + 70, H * 0.84]], 6);
    } else if (o === 'shirt' || o === 'kurta') {
      if (o === 'shirt') lower(H * 0.82, L.lungi ?? L.pants ?? '#3a3a48'); else if (L.lungi) lower(H * 0.9, L.lungi);
      line([[fx, 0], [fx, o === 'kurta' ? 170 : H * 0.8]], 5); for (const y of [40, 90, 140]) { g.fillStyle = L.second; g.beginPath(); g.arc(fx + 12, y, 8, 0, 7); g.fill(); line([[fx + 4, y], [fx + 20, y]], 3); }
      g.fillStyle = L.second; g.beginPath(); g.moveTo(fx - 60, 0); g.lineTo(fx - 8, 50); g.lineTo(fx - 50, 60); g.fill(); g.beginPath(); g.moveTo(fx + 60, 0); g.lineTo(fx + 8, 50); g.lineTo(fx + 50, 60); g.fill();
      if (L.dupatta) { g.fillStyle = L.dupatta; g.beginPath(); g.moveTo(fx - 140, 0); g.quadraticCurveTo(fx, 160, fx + 140, 0); g.lineTo(fx + 150, 30); g.quadraticCurveTo(fx, 200, fx - 150, 30); g.fill(); }
    } else if (o === 'saree') {
      g.fillStyle = L.accent; g.fillRect(0, H - 40, W, 40); line([[0, H - 40], [W, H - 40]], 5);
      g.fillStyle = L.second; g.beginPath(); g.moveTo(fx - 160, 0); g.lineTo(fx - 60, 0); g.lineTo(fx + 170, H * 0.65); g.lineTo(fx + 70, H * 0.65); g.fill(); line([[fx - 60, 0], [fx + 170, H * 0.65]], 12, L.accent);
    } else if (o === 'dress') {
      g.fillStyle = L.accent; g.fillRect(0, H * 0.42, W, 26); line([[0, H * 0.42], [W, H * 0.42]], 4); line([[0, H * 0.42 + 26], [W, H * 0.42 + 26]], 4);
      if (L.dots) { g.fillStyle = L.dots; for (let y = 20; y < H; y += 46) for (let x = (y / 46) % 2 * 23; x < W; x += 46) { g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); } }
      g.fillStyle = L.second; g.beginPath(); g.ellipse(fx - 40, 14, 44, 26, 0.3, 0, 7); g.fill(); g.beginPath(); g.ellipse(fx + 40, 14, 44, 26, -0.3, 0, 7); g.fill();
    } else if (o === 'overalls') {
      lower(H * 0.6, L.second); g.fillStyle = L.second; g.fillRect(fx - 90, H * 0.3, 180, H * 0.3); line([[fx - 90, H * 0.3], [fx + 90, H * 0.3]], 5);
      line([[fx - 80, H * 0.3], [fx - 120, 0]], 22, L.second); line([[fx + 80, H * 0.3], [fx + 120, 0]], 22, L.second);
    } else if (o === 'kid') { for (let y = 20; y < H * 0.7; y += 60) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y, W, 22); } lower(H * 0.72, L.second); }
    if (L.apron) { g.fillStyle = '#efe4cc'; g.beginPath(); g.moveTo(fx - 130, 170); g.lineTo(fx + 130, 170); g.lineTo(fx + 150, H); g.lineTo(fx - 150, H); g.fill(); line([[fx - 130, 170], [fx + 130, 170], [fx + 150, H]], 5); line([[fx - 130, 170], [fx - 150, H]], 5); }
    // soft fold shading toward the sides (the 3D toon light does the rest)
    const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(28,26,46,0)'); gr.addColorStop(1, 'rgba(28,26,46,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
  }, false, 760, 18);
}
